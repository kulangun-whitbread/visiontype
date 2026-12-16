import { plainEvent, strategyLabel, codeOrder, type Code } from '../data'
import { TODAY } from '../period'
import { approvalNeed, clFor, pmFor, type LogicChange, type Thresholds } from '../flow'
import { stayFromLabel, type ProgressChange, type ProgressEvent, type ProgressStatus } from './header.ts'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function iso(year: number, monthIndex: number, day: number) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function stampToEvent(id: string, stamp: string, actorName: string, actorType: 'system' | 'person', type: ProgressEvent['type'], role?: string): ProgressEvent | null {
  const time = stamp.match(/(\d{1,2}):(\d{2})/)
  const date = stamp.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/)
  if (!date) return null
  const month = MONTHS.indexOf(date[2])
  const year = month <= 1 ? Number(TODAY.slice(0, 4)) + 1 : Number(TODAY.slice(0, 4))
  const hh = time ? time[1].padStart(2, '0') : '00'
  const mm = time ? time[2] : '00'
  return { id, at: `${iso(year, month, Number(date[1]))}T${hh}:${mm}:00+00:00`, actorType, actorName, role, type, hasTime: !!time }
}

function statusOf(status: LogicChange['status']): ProgressStatus {
  if (status === 'processing') return 'being_processed'
  if (status === 'live' || status === 'auto') return 'live'
  if (status === 'rejected' || status === 'returned') return 'rejected'
  return 'awaiting_approval'
}

function direction(from: Code, to: Code): ProgressChange['direction'] {
  if (from === to) return 'same'
  const a = codeOrder.indexOf(from)
  const b = codeOrder.indexOf(to)
  if (from === 'OFF' || to === 'OFF' || a < 0 || b < 0) return 'other'
  return b < a ? 'down' : 'up'
}

/** The progress header's change, with ISO dates and an append-only event list. */
export function changeFromLogic(c: LogicChange, thresholds: Thresholds, tracking: boolean): ProgressChange {
  const stay = stayFromLabel(c.dates, TODAY)
  const need = approvalNeed(c, thresholds)
  const auto = c.status === 'auto' || need === 'none'
  const status = statusOf(c.status)
  const pmRequired = !auto
  const clRequired = !auto && need === 'cl'
  const pendingRole = status === 'awaiting_approval' ? (c.status === 'pending_cl' ? 'cl' : 'pm') : status === 'rejected' ? (c.clBy ? 'cl' : 'pm') : null
  const events: ProgressEvent[] = []
  const suggested = stampToEvent(`${c.id}-suggested`, c.requested, c.suggestedBy && c.suggestedBy !== 'System' ? c.suggestedBy : 'System', c.suggestedBy && c.suggestedBy !== 'System' ? 'person' : 'system', 'suggested')
  if (suggested) events.push(suggested)
  if (c.pmBy) {
    const ev = stampToEvent(`${c.id}-pm`, c.pmAt || c.requested, c.pmBy, 'person', 'pm_approved', 'Pricing manager')
    if (ev) events.push(ev)
  }
  if (c.clBy) {
    const ev = stampToEvent(`${c.id}-cl`, c.clAt || c.requested, c.clBy, 'person', 'cl_approved', 'Commercial lead')
    if (ev) events.push(ev)
  }
  if (status === 'being_processed' || status === 'live') {
    const ev = stampToEvent(`${c.id}-upload`, c.liveAt || c.requested, 'Pricing Ops', 'person', 'uploaded', 'Pricing Ops')
    if (ev) events.push(ev)
  }
  if (status === 'live' && c.liveAt) {
    const ev = stampToEvent(`${c.id}-live`, c.liveAt, 'ATE', 'system', 'live')
    if (ev) events.push(ev)
  }
  if (status === 'rejected') {
    const name = c.returnReason?.match(/by ([A-Z][\w'’]+(?: [A-Z][\w'’]+)*)/)?.[1] || (pendingRole === 'cl' ? clFor(c) : pmFor(c))
    const ev = stampToEvent(`${c.id}-rejected`, c.requested, name, 'person', 'rejected')
    if (ev) events.push(ev)
  }
  const anchor = stay?.start ?? TODAY
  return {
    id: c.id,
    hotelId: c.hotel,
    hotelName: c.hotel,
    location: c.region,
    headline: plainEvent(c.event),
    strategyFrom: strategyLabel(c.from),
    strategyTo: strategyLabel(c.to),
    direction: direction(c.from, c.to),
    rateChangePct: c.delta,
    stayStart: anchor,
    stayEnd: stay?.end ?? anchor,
    deadline: anchor,
    status,
    tracking,
    events,
    pmName: pmFor(c),
    clName: clFor(c),
    pmRequired,
    clRequired,
    pendingRole,
    liveSince: status === 'live' ? (events.find((e) => e.type === 'live')?.at ?? anchor) : undefined,
    rejectedBy: status === 'rejected' ? events.find((e) => e.type === 'rejected')?.actorName : undefined,
    datesFallback: stay ? undefined : c.dates,
  }
}
