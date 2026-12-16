import { LOAD_TIMEOUT_MS, TIMEZONE, countdownThresholds } from './config.ts'

export type ProgressStatus = 'awaiting_approval' | 'being_processed' | 'live' | 'ended' | 'rejected'
export type StepId = 'suggested' | 'pm' | 'cl' | 'processing' | 'live'
export type StepVisual = 'done' | 'current' | 'upcoming' | 'skipped' | 'rejected'
export type PillVariant = 'neutral' | 'soft' | 'urgent' | 'overdue'
export type PillIcon = 'clock' | 'alarm' | 'warning'

export interface ProgressEvent {
  id: string
  /** ISO datetime with a numeric offset, for example 2026-12-14T08:40:00+00:00. */
  at: string
  actorType: 'system' | 'person'
  actorName: string
  role?: string
  type: 'suggested' | 'pm_approved' | 'cl_approved' | 'uploaded' | 'live' | 'ended' | 'rejected'
  note?: string
  hasTime?: boolean
}

export interface ProgressChange {
  id: string
  hotelId: string
  hotelName: string
  location: string
  headline: string
  strategyFrom: string
  strategyTo: string
  direction: 'up' | 'down' | 'same' | 'other'
  rateChangePct: number
  /** ISO dates, YYYY-MM-DD. Deadline defaults to stayStart when the record has none. */
  stayStart: string
  stayEnd: string
  deadline: string
  status: ProgressStatus
  tracking: boolean
  events: ProgressEvent[]
  pmName: string
  clName: string
  pmRequired: boolean
  clRequired: boolean
  /** Who status says is waiting, when status is awaiting_approval. */
  pendingRole: 'pm' | 'cl' | null
  liveSince?: string
  endedOn?: string
  rejectedBy?: string
  /** Yearless prototype label, used only when the stay could not be given a year. */
  datesFallback?: string
}

export interface StepView {
  id: StepId
  label: string
  state: StepVisual
  subline: string
}

export interface HeaderModel {
  currentStepIndex: number
  steps: StepView[]
  status: ProgressStatus
  chip: { variant: ProgressStatus; label: string }
  stayLabel: string
  summary: string
  rateLabel: string
  deadlineVisible: boolean
  deadlineText: string
  daysLeft: number | null
  pill: { variant: PillVariant; text: string; icon: PillIcon } | null
  warning?: string
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const STEP_LABEL: Record<StepId, string> = {
  suggested: 'Suggested',
  pm: 'Pricing manager',
  cl: 'Commercial lead',
  processing: 'Being processed',
  live: 'Live',
}
const CHIP_LABEL: Record<ProgressStatus, string> = {
  awaiting_approval: 'Awaiting your approval',
  being_processed: 'Being processed',
  live: 'Live',
  ended: 'Ended',
  rejected: 'Rejected',
}

function parts(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!match) return null
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  if (m < 1 || m > 12 || d < 1 || d > 31) return null
  return { y, m, d, utc: Date.UTC(y, m - 1, d) }
}

/** Whole calendar days from `fromIso` to `toIso`. Negative when `toIso` is earlier. */
export function daysBetween(fromIso: string, toIso: string): number | null {
  const a = parts(fromIso)
  const b = parts(toIso)
  if (!a || !b) return null
  return Math.round((b.utc - a.utc) / 86_400_000)
}

export function weekdayName(iso: string): string | null {
  const p = parts(iso)
  return p ? WEEKDAYS[new Date(p.utc).getUTCDay()] : null
}

export function formatDay(iso: string, today: string): string | null {
  const p = parts(iso)
  const t = parts(today)
  if (!p || !t) return null
  const year = p.y !== t.y ? ` ${p.y}` : ''
  return `${WEEKDAYS[new Date(p.utc).getUTCDay()]} ${p.d} ${MONTHS[p.m - 1]}${year}`
}

/** Inclusive night count. A Friday-to-Sunday stay is 3 nights, whatever the deadline is. */
export function stayLabel(start: string, end: string, today: string): string | null {
  const nights = daysBetween(start, end)
  const a = parts(start)
  const b = parts(end)
  const t = parts(today)
  if (nights == null || !a || !b || !t) return null
  const count = nights + 1
  const sameMonth = a.y === b.y && a.m === b.m
  const wd = (utc: number) => WEEKDAYS[new Date(utc).getUTCDay()]
  const startText = sameMonth
    ? `${wd(a.utc)} ${a.d}`
    : `${wd(a.utc)} ${a.d} ${MONTHS[a.m - 1]}${a.y !== t.y ? ` ${a.y}` : ''}`
  const endText = `${wd(b.utc)} ${b.d} ${MONTHS[b.m - 1]}${b.y !== t.y ? ` ${b.y}` : ''}`
  return `${startText} – ${endText}, ${count} ${count === 1 ? 'night' : 'nights'}`
}

const MONTH_INDEX: Record<string, number> = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 }

/** A stay this far before today was given last year's date. February in the demo is February 2027. */
const STALE_STAY_DAYS = 60

function isoDate(year: number, monthIndex: number, day: number) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Puts a day and month on the coming occurrence, unless the label already names the year. */
function placeStayDay(day: number, monthIndex: number, explicitYear: number | undefined, today: string) {
  if (explicitYear) return isoDate(explicitYear, monthIndex, day)
  const year = Number(today.slice(0, 4))
  const first = isoDate(year, monthIndex, day)
  const delta = daysBetween(today, first)
  return delta != null && delta < -STALE_STAY_DAYS ? isoDate(year + 1, monthIndex, day) : first
}

/**
 * Gives a stored stay label a year. Prototype labels omit it. A date already far in the past,
 * such as February while today is December, is the next year. An explicit year is kept.
 */
export function stayFromLabel(label: string, today: string): { start: string; end: string } | null {
  if (/next/i.test(label)) return null
  const cleaned = label.replace(/,?\s*\d+\s+nights?\b/gi, '')
  const found = [...cleaned.matchAll(/(\d{1,2})(?:\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?(?:\s+(20\d{2}))?/g)]
  if (!found.length) return null
  const withMonth = found.filter((m) => m[2])
  const lastMon = withMonth[withMonth.length - 1]?.[2]
  if (!lastMon) return null
  const firstMon = withMonth[0][2]
  const startYear = withMonth[0][3] ? Number(withMonth[0][3]) : undefined
  const endYear = withMonth[withMonth.length - 1][3] ? Number(withMonth[withMonth.length - 1][3]) : undefined
  const start = placeStayDay(Number(found[0][1]), MONTH_INDEX[firstMon], startYear, today)
  let end = placeStayDay(Number(withMonth[withMonth.length - 1][1]), MONTH_INDEX[lastMon], endYear, today)
  if (end < start) {
    const p = parts(end)
    if (!p) return null
    end = isoDate(p.y + 1, p.m - 1, p.d)
  }
  return end >= start ? { start, end } : null
}

export function londonDate(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

/** Milliseconds until the next Europe/London midnight, for the countdown to re-read the date. */
export function msUntilLondonMidnight(now: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(now)
  const num = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  const elapsed = ((num('hour') * 60 + num('minute')) * 60 + num('second')) * 1000
  const left = 86_400_000 - elapsed
  return left > 0 ? left : 1000
}

function dayText(days: number): string {
  if (days === 0) return 'Due today'
  if (days === 1) return '1 day left'
  return `${days} days left`
}

/** The countdown pill. Hidden once the change is live, ended or rejected. Null if the deadline is not a date. */
export function pillFor(days: number | null, status: ProgressStatus): HeaderModel['pill'] {
  if (days == null) return null
  if (status !== 'awaiting_approval' && status !== 'being_processed') return null
  if (days >= countdownThresholds.neutralFrom) return { variant: 'neutral', text: dayText(days), icon: 'clock' }
  if (days >= countdownThresholds.softFrom) return { variant: 'soft', text: dayText(days), icon: 'clock' }
  if (days >= countdownThresholds.dueFrom) return { variant: 'urgent', text: dayText(days), icon: 'alarm' }
  const n = Math.abs(days)
  return { variant: 'overdue', text: `Overdue by ${n} ${n === 1 ? 'day' : 'days'}`, icon: 'warning' }
}

function summaryOf(c: ProgressChange): string {
  if (c.direction === 'same') return `Stay on ${c.strategyFrom}`
  const verb = c.direction === 'down' ? 'Push volume' : c.direction === 'up' ? 'Push rate' : 'Move'
  return `${verb}, from ${c.strategyFrom} to ${c.strategyTo}`
}

function rateLabel(pct: number): string {
  const sign = pct > 0 ? '+' : pct < 0 ? '−' : ''
  return `${sign}${Math.abs(pct)}% rate change`
}

/** A later phase claimed by the event log. Approvals alone do not claim one, so a pending change with only a suggestion agrees with awaiting_approval. */
function phaseFromEvents(events: ProgressEvent[]): ProgressStatus | null {
  if (events.some((e) => e.type === 'rejected')) return 'rejected'
  if (events.some((e) => e.type === 'ended')) return 'ended'
  if (events.some((e) => e.type === 'live')) return 'live'
  if (events.some((e) => e.type === 'uploaded')) return 'being_processed'
  return null
}

function statesFor(c: ProgressChange): StepVisual[] {
  const pm = (done: StepVisual): StepVisual => (c.pmRequired ? done : 'skipped')
  const cl = (done: StepVisual): StepVisual => (c.clRequired ? done : 'skipped')
  if (c.status === 'being_processed') return ['done', pm('done'), cl('done'), 'current', 'upcoming']
  if (c.status === 'live' || c.status === 'ended') return ['done', pm('done'), cl('done'), 'done', 'done']
  if (c.status === 'rejected') {
    const at = c.pendingRole === 'cl' ? 2 : 1
    const steps: StepVisual[] = ['done', 'upcoming', 'upcoming', 'upcoming', 'upcoming']
    steps[1] = c.pmRequired ? (at > 1 ? 'done' : 'rejected') : 'skipped'
    steps[2] = !c.clRequired ? 'skipped' : at === 2 ? 'rejected' : 'upcoming'
    return steps
  }
  if (c.pendingRole === 'cl') return ['done', pm('done'), 'current', 'upcoming', 'upcoming']
  if (!c.pmRequired && c.clRequired) return ['done', 'skipped', 'current', 'upcoming', 'upcoming']
  return ['done', c.pmRequired ? 'current' : 'skipped', cl('upcoming'), 'upcoming', 'upcoming']
}

/** Who acted. The clock time stays in History, so the bar does not repeat it. */
function actor(event: ProgressEvent | undefined): string {
  return event?.actorName ?? ''
}

function subline(id: StepId, state: StepVisual, c: ProgressChange, today: string): string {
  if (state === 'skipped') return 'Not required'
  if (id === 'suggested') return state === 'done' ? actor(c.events.find((e) => e.type === 'suggested')) : ''
  if (id === 'pm') {
    if (state === 'rejected') return `Rejected by ${c.rejectedBy || c.pmName}`
    if (state === 'done') return actor(c.events.find((e) => e.type === 'pm_approved')) || c.pmName
    return `Next: ${c.pmName}`
  }
  if (id === 'cl') {
    if (state === 'rejected') return `Rejected by ${c.rejectedBy || c.clName}`
    if (state === 'done') return actor(c.events.find((e) => e.type === 'cl_approved')) || c.clName
    return `Next: ${c.clName}`
  }
  if (id === 'processing') {
    if (state === 'current') return 'Uploading to ATE'
    if (state === 'done') return 'Uploaded to ATE'
    return ''
  }
  if (state === 'done' && c.status === 'ended') {
    const day = formatDay(c.endedOn || c.stayEnd, today)
    return day ? `Ended ${day}` : 'Ended'
  }
  if (state === 'done') {
    const fromEvent = c.events.find((e) => e.type === 'live')
    const day = formatDay(c.liveSince || fromEvent?.at || c.stayStart, today)
    return day ? `Live since ${day}` : 'Live'
  }
  return ''
}

const STEP_IDS: StepId[] = ['suggested', 'pm', 'cl', 'processing', 'live']

/** Everything the header renders, from the change and today's date. Nothing here is stored on the change. */
export function selectHeader(c: ProgressChange, today: string): HeaderModel {
  const claimed = phaseFromEvents(c.events)
  const warning = claimed && claimed !== c.status ? `Events imply ${claimed} but status is ${c.status}. Showing the status.` : undefined
  if (warning) console.warn(warning)
  const usable: ProgressChange = warning
    ? { ...c, events: c.events.filter((e) => e.type === 'suggested' || e.type === 'pm_approved' || e.type === 'cl_approved') }
    : c
  const states = statesFor(c)
  const steps = STEP_IDS.map((id, i) => ({ id, label: STEP_LABEL[id], state: states[i], subline: subline(id, states[i], usable, today) }))
  const days = daysBetween(today, c.deadline)
  const overdue = days != null && days < 0
  const deadlineDay = formatDay(c.deadline, today)
  const visible = c.status === 'awaiting_approval' || c.status === 'being_processed'
  return {
    currentStepIndex: states.indexOf('current'),
    steps,
    status: c.status,
    chip: { variant: c.status, label: CHIP_LABEL[c.status] },
    stayLabel: c.datesFallback || stayLabel(c.stayStart, c.stayEnd, today) || '',
    summary: summaryOf(c),
    rateLabel: rateLabel(c.rateChangePct),
    deadlineVisible: visible && !!deadlineDay,
    deadlineText: deadlineDay ? `${overdue ? 'Was due live by' : 'Live by'} ${deadlineDay}` : '',
    daysLeft: visible ? days : null,
    pill: visible ? pillFor(days, c.status) : null,
    warning,
  }
}

export type LoadResult<T> = { kind: 'data'; value: T } | { kind: 'empty' } | { kind: 'error'; retry: true; message: string }

/** Resolves to data, an empty record, or an error. A fetch that does not settle becomes an error with Retry. */
export function loadChange<T>(fetcher: () => Promise<T | null | undefined>, timeoutMs = LOAD_TIMEOUT_MS): Promise<LoadResult<T>> {
  return new Promise((resolve) => {
    let settled = false
    const finish = (result: LoadResult<T>) => {
      if (settled) return
      settled = true
      resolve(result)
    }
    const timer = setTimeout(() => finish({ kind: 'error', retry: true, message: 'This change took too long to load.' }), timeoutMs)
    fetcher().then(
      (value) => {
        clearTimeout(timer)
        finish(value == null ? { kind: 'empty' } : { kind: 'data', value })
      },
      () => {
        clearTimeout(timer)
        finish({ kind: 'error', retry: true, message: 'This change could not be loaded.' })
      },
    )
  })
}

/** Result of a Track toggle. On failure the previous value stands, with an error the button can show. */
export function nextTracking(current: boolean, succeeded: boolean): { tracking: boolean; error: string } {
  if (succeeded) return { tracking: !current, error: '' }
  return { tracking: current, error: 'Could not update tracking. Try again.' }
}
