import { useState } from 'react'
import { ArrowRight, Check, ChevronDown, Search, X, CircleCheck, Download, Radio, ThumbsDown, ThumbsUp, TriangleAlert, Undo2 } from 'lucide-react'
import { codeOrder, plainEvent, strategyLabel, type AppState, type SetState } from '../data'
import { awaitingText, ABERDEEN, approvalNeed, clFor, effStatus, estateHotels, hash, inPortfolio, intentShort, openHours, pmFor, who, WEMBLEY, type Clock, type LogicChange, type Thresholds } from '../flow'
import { Badge, Button, Card, Pill, Sub, cx } from '../components/ui'
import { Columns } from '../components/charts'
import StatusMenu from '../components/StatusMenu'
import PeriodPicker from '../components/PeriodPicker'
import { periodMatchesLabel } from '../period'
import { StrategyTag } from './Estate'

type P = { st: AppState; set: SetState }

export default function Review({ st, set }: P) {
  return (
    <StatusOutcome st={st} set={set} />
  )
}

/* ------------------------------ Status labels ------------------------------ */

export type Rag = 'green' | 'amber' | 'red' | 'grey'
type Verdict = { v: 'Met' | 'On track' | 'Behind' | 'Off track' | 'Too early' | 'Not live yet'; rag: Rag; /** Short actual result for lists. */ actual: string; result: string }

/** Scores a live change against its intent. Green at target, amber from 50% of it, red below. */
export function verdictFor(c: LogicChange, clock: Clock): Verdict {
  if (c.status !== 'live') return { v: 'Not live yet', rag: 'grey', actual: 'Not live yet', result: 'Results appear once the change is live.' }
  const late = clock === '14d'
  switch (c.id) {
    case WEMBLEY: return late ? { v: 'Met', rag: 'green', actual: 'ARR +22%, occupancy 97%', result: 'ARR +22% with occupancy at 97% on the event nights' } : { v: 'Too early', rag: 'grey', actual: 'Event nights not reached yet', result: 'The event nights (18–20 Dec) have not happened yet' }
    case ABERDEEN: return late ? { v: 'On track', rag: 'green', actual: 'Occupancy +9 pts after 14 days', result: 'Occupancy +9 pts after 14 days; RevPAR gap to plan narrowed from −12.4% to −5.8%' } : { v: 'Too early', rag: 'grey', actual: 'Live for under a day', result: 'Live for less than a day' }
    case 'tr-nec': return { v: 'Met', rag: 'green', actual: 'RevPAR +6.2% vs forecast', result: 'RevPAR +6.2% vs forecast, ahead of the +5% target' }
    case 'tr-edinburgh': return { v: 'On track', rag: 'green', actual: 'Pace holding at +19% at the higher rate', result: 'ARR +18% as intended; booking pace holding at +19%, above the +15% guardrail' }
    case 'tr-liverpool': return { v: 'Met', rag: 'green', actual: 'ARR +12%, occupancy on forecast', result: 'ARR +12% as intended with occupancy in line with forecast' }
    case 'tr-oxford': return { v: 'On track', rag: 'green', actual: 'Occupancy +8 pts after 7 days', result: 'Occupancy +8 pts after 7 days; ARR within 10% of baseline' }
    case 'tr-newcastle': return { v: 'Met', rag: 'green', actual: 'Sold out, ARR +11%', result: 'Sold out on match night at an ARR 11% above forecast' }
    case 'tr-cardiff': return { v: 'Behind', rag: 'amber', actual: 'ARR +16%, occupancy 6 pts below forecast', result: 'ARR is +16% as intended, but forward occupancy is 6 pts below forecast since the rate rise, breaching the guardrail' }
    default: return { v: 'Too early', rag: 'grey', actual: 'Not enough nights yet', result: 'Not enough nights yet to judge' }
  }
}
export const verdictTone: Record<Verdict['v'], 'success' | 'info' | 'warning' | 'destructive' | 'neutral'> = { Met: 'success', 'On track': 'success', Behind: 'warning', 'Off track': 'destructive', 'Too early': 'neutral', 'Not live yet': 'neutral' }
export const ragDot: Record<Rag, string> = { green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-red-500', grey: 'bg-gray-300' }

/** Underperforming changes automatically raise a strategy review for the pricing manager. */
export const strategyReviewFor = (c: LogicChange, vd: Verdict) =>
  vd.rag === 'amber' || vd.rag === 'red' ? { title: `Adjust strategy: ${c.hotel}`, created: 'Created automatically · Mon 14 Dec, 10:40', owner: pmFor(c) } : null

const statusLabel = (c: LogicChange, persona: AppState['persona']) =>
  awaitingText(c.status, persona) ? awaitingText(c.status, persona)! : ({ pending: `Awaiting ${pmFor(c)}`, pending_cl: `Awaiting ${clFor(c)}`, processing: 'Being processed', live: 'Live', rejected: 'Rejected', returned: 'Returned to draft', auto: 'Auto-applied' })[c.status]
const statusTone = (c: LogicChange) => ({ pending: 'warning', pending_cl: 'info', processing: 'brand', live: 'success', rejected: 'destructive', returned: 'neutral', auto: 'neutral' } as const)[c.status]

/* ----------------------------- Status & outcome ---------------------------- */

function StatusOutcome({ st, set }: P) {
  const t = st.thresholds
  const list = st.lchanges.filter((c) => inPortfolio(c, st.portfolio) && effStatus(c, t) !== 'auto')
  const groups: Record<AppState['rfilter'], (c: LogicChange) => boolean> = {
    all: () => true,
    awaiting: (c) => c.status === 'pending' || c.status === 'pending_cl',
    processing: (c) => c.status === 'processing',
    live: (c) => c.status === 'live',
    returned: (c) => c.status === 'returned' || c.status === 'rejected',
    tracked: (c) => st.tracked[c.id] != null,
  }
  const labels: [AppState['rfilter'], string][] = [['all', 'All'], ['awaiting', 'Needs approval'], ['processing', 'Processing'], ['live', 'Live'], ['returned', 'Returned']]
  const [trackedOnly, setTrackedOnly] = useState(st.rfilter === 'tracked')
  const [q, setQ] = useState('')
  const [period, setPeriod] = useState('')
  const status = st.rfilter === 'tracked' ? 'all' : st.rfilter
  const dated = list.filter((c) => periodMatchesLabel(period, c.dates))
  const count = (k: AppState['rfilter']) => dated.filter((c) => groups[k](c) && (!trackedOnly || groups.tracked(c))).length
  const shown = dated.filter((c) => groups[status](c) && (!trackedOnly || groups.tracked(c)) && (!q || `${c.hotel} ${plainEvent(c.event)}`.toLowerCase().includes(q.toLowerCase())))
  const sel = shown.find((c) => c.id === st.selR) || shown[0]

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
      <Card className="flex flex-col lg:sticky lg:top-0 lg:max-h-[calc(100vh-220px)]">
        <div className="flex flex-none flex-col gap-3 border-b border-gray-200 p-4">
          <label className="flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-surface px-2.5 text-gray-400 focus-within:border-brand-400">
            <Search className="size-4 flex-none" />
            <input aria-label="Search changes" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search hotel or change" className="min-w-0 flex-1 bg-transparent text-[13px] text-gray-900 outline-none placeholder:text-gray-400" />
            {q && <button aria-label="Clear search" onClick={() => setQ('')} className="cursor-pointer text-gray-400 hover:text-gray-700"><X className="size-4" /></button>}
          </label>
          <div className="flex flex-col items-start gap-3 py-1">
            <StatusMenu
              urgentKey="awaiting"
              value={status}
              options={labels.map(([k, l]) => ({ k, l, n: count(k) }))}
              onChange={(k) => set({ rfilter: k })}
              aside={(
                <label className="flex cursor-pointer items-center gap-2 text-[13px] whitespace-nowrap text-gray-700">
                  <input type="checkbox" checked={trackedOnly} onChange={() => setTrackedOnly(!trackedOnly)} className="size-4 cursor-pointer rounded border-gray-300 accent-[var(--color-brand-600)]" />Tracked only
                </label>
              )}
            />
            <div className="w-full">
              <div className="eyebrow mb-1.5">Planning period</div>
              <PeriodPicker minDate={null} value={period} onChange={setPeriod} />
            </div>
          </div>
        </div>
        <div className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto">
          {shown.length === 0 && <div className="px-4 py-10 text-center text-sm text-gray-500">No changes here.</div>}
          {shown.map((c) => {
            const on = sel?.id === c.id
            const vd = verdictFor(c, st.clock)
            return (
              <button key={c.id} onClick={() => set({ selR: c.id })} className={cx('block w-full cursor-pointer px-4 py-3 text-left transition-colors', on ? 'bg-brand-50/70 shadow-[inset_3px_0_0_var(--color-brand-600)]' : 'hover:bg-gray-50')}>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13px] font-semibold text-gray-900">{c.hotel}</span>
                  {st.tracked[c.id] != null && <Radio className="size-3.5 flex-none text-sky-600" />}
                </div>
                <div className="mt-0.5 truncate text-xs text-gray-500">{plainEvent(c.event)}</div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge variant={statusTone(c)} dot>{statusLabel(c, st.persona)}</Badge>
                  {c.status === 'live' && vd.v !== 'Too early' && <Badge variant={verdictTone[vd.v]}>{vd.v}</Badge>}
                  {c.status === 'live' && st.outMark[c.id] && <Badge variant="neutral">Right call: {st.outMark[c.id] === 'y' ? 'Yes' : 'No'}</Badge>}
                </div>
              </button>
            )
          })}
        </div>
      </Card>
      {sel ? <Detail key={sel.id} c={sel} st={st} set={set} /> : <Card className="p-10 text-center text-sm text-gray-500">Select a change.</Card>}
    </div>
  )
}

function Detail({ c, st, set }: P & { c: LogicChange }) {
  const [toast, setToast] = useState('')
  const me = who(st).name
  const vd = verdictFor(c, st.clock)
  const review = strategyReviewFor(c, vd)
  const canWithdraw = (c.status === 'pending' || c.status === 'pending_cl') && (c.pmBy === me || c.suggestedBy === me)
  const outcome = st.clock === '14d' && c.status === 'live' ? outcomes[c.id] : undefined
  const notify = (m: string) => { setToast(m); window.setTimeout(() => setToast(''), 3000) }
  const withdraw = () => { set({ lchanges: st.lchanges.map((x) => (x.id === c.id ? { ...x, status: 'returned', returnReason: `Cancelled by ${me}` } : x)) }); notify('Request cancelled and returned to draft') }
  const model = () => set({ screen: 'workspace', wsMode: 'compare', wsHotel: c.hotel, reviseOf: null, wsReturn: { screen: 'changes', selR: c.id } })
  const conf = c.id === WEMBLEY ? 84 : Math.max(66, Math.min(88, 82 - Math.floor(Math.abs(c.delta) / 3) + (Math.abs(hash(c.id)) % 5)))

  const download = () => {
    const rows = [['When', 'Event'], ...timelineItems(c).map(([w, e]) => [w, e])]
    const csv = rows.map((r) => r.map((x) => `"${x.replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `audit-trail-${c.id}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {toast && <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-medium text-emerald-800"><Check className="size-4" />{toast}</div>}
      <Card className="divide-y divide-gray-200">
        <section className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-gray-500">
                <Badge variant={statusTone(c)} dot>{statusLabel(c, st.persona)}</Badge>
                {!!c.version && c.version > 1 && <Badge variant="info">Version {c.version}</Badge>}
                <span className="font-medium text-gray-800">{c.hotel}, {c.region}</span>
                <span className="text-gray-300">·</span>
                <span>{c.dates}</span>
              </div>
              <h2 className="mt-3 text-[22px] leading-snug font-semibold tracking-tight text-gray-900">{plainEvent(c.event)}</h2>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-gray-900"><StrategyTag code={c.from} /><span className="text-gray-400">→</span><StrategyTag code={c.to} /><b className="ml-2 font-semibold tabular">{c.delta > 0 ? '+' : c.delta < 0 ? '−' : ''}{Math.abs(c.delta)}%</b></div>
            </div>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              {canWithdraw && <Button variant="outline" size="sm" icon={<Undo2 />} onClick={withdraw}>Cancel request</Button>}
              <TrackControl c={c} st={st} set={set} notify={notify} inline />
              <Button variant="ghost" size="sm" icon={<Download />} onClick={download}>Audit trail</Button>
            </div>
          </div>
          {(c.status === 'returned' || c.status === 'rejected') && <div className="mt-4 rounded-lg bg-gray-50 px-4 py-3 text-[13px] text-gray-700">{c.returnReason || 'Rejected'}. The creator has been notified.</div>}
          {c.status === 'live' && <div className="mt-4 flex items-center gap-2 text-[13px] text-emerald-800"><CircleCheck className="size-4" />Confirmed live in RMS and Opera · {c.liveAt}</div>}
        </section>

        <section className="px-6 py-5">
          <LiveTrack c={c} hrs={openHours(c, st.clock)} />
        </section>

        {c.intent && (
          <section className="px-6 py-5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15px] font-semibold text-gray-900">Intent vs result</h3>
              <Badge variant={verdictTone[vd.v]} dot>{vd.v}</Badge>
            </div>
            <div className="mt-4 grid grid-cols-1 divide-y divide-gray-200 md:grid-cols-3 md:divide-x md:divide-y-0">
              <div className="py-3 md:py-0 md:pr-5">
                <Sub>Intended</Sub>
                <div className="mt-1 text-[13.5px] font-medium text-gray-900">{intentShort(c.intent)}</div>
                {c.intent.guardrail !== 'None' && <div className="mt-1 text-[13px] text-gray-700">Guardrail: {c.intent.guardrail.charAt(0).toLowerCase() + c.intent.guardrail.slice(1)}</div>}
              </div>
              <div className="py-3 md:px-5 md:py-0">
                <Sub>Result so far</Sub>
                <div className="mt-1 text-[13.5px] font-medium text-gray-900">{vd.result}</div>
              </div>
              <div className="py-3 md:py-0 md:pl-5">
                <Sub>Recommended vs actioned</Sub>
                <div className="mt-1 text-[13.5px] font-medium text-gray-900">{c.version && c.version > 1 ? `Engine recommended a different option; actioned version ${c.version} (${strategyLabel(c.to)})` : `Actioned as recommended (${strategyLabel(c.to)})`}</div>
              </div>
            </div>
            {c.status === 'live' && <RightDecision key={c.id} id={c.id} st={st} set={set} />}
            {review && (
              <div className={cx('mt-4 flex flex-wrap items-center gap-3 rounded-xl border p-4 text-[13px]', vd.rag === 'red' ? 'border-red-200 bg-red-50/60 text-red-900' : 'border-amber-200 bg-amber-50/60 text-amber-900')}>
                <TriangleAlert className={cx('size-4 flex-none', vd.rag === 'red' ? 'text-red-600' : 'text-amber-600')} />
                <span className="flex-1"><b className="font-semibold">Underperforming against intent.</b> A strategy review was created automatically for {review.owner} ({review.created.split(' · ')[1]}).</span>
                <Button size="sm" onClick={model} iconRight={<ArrowRight />}>Adjust strategy</Button>
              </div>
            )}
          </section>
        )}

        {outcome && (
          <section className="px-6 py-5">
            <Outcome o={outcome} />
          </section>
        )}

        <section className="px-6 py-5">
          <h3 className="text-[15px] font-semibold text-gray-900">History</h3>
          <ProgressHistory c={c} conf={conf} thresholds={st.thresholds} />
        </section>

        <details className="group px-6">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-[15px] font-semibold text-gray-900 [&::-webkit-details-marker]:hidden">
            What influenced this change
            <ChevronDown className="size-4 flex-none text-gray-500 transition-transform group-open:rotate-180" />
          </summary>
          <div className="pb-5">
            {c.rule && <p className="pb-2 text-[13px] text-gray-600">Applied by rule: {c.rule}</p>}
            <ul>
              {influenceRows(c, conf).map(([name, value], i) => (
                <li key={`${name}-${i}`} className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-gray-100 py-2.5 text-[13px] first:border-t-0">
                  <span className="font-medium text-gray-900">{name}</span>
                  <span className="text-right text-gray-600">{value}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-gray-500">Snapshot from {c.requested}. These figures do not change after the decision.</p>
          </div>
        </details>
      </Card>
    </div>
  )
}

/** Yes/No feedback on a live change. Once answered it shows the choice, with a way back to the buttons. */
function RightDecision({ id, st, set }: P & { id: string }) {
  const mark = st.outMark[id]
  const [changing, setChanging] = useState(false)
  const pick = (v: 'y' | 'n') => { set({ outMark: { ...st.outMark, [id]: v } }); setChanging(false) }
  const answered = !!mark && !changing
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4 text-[13px]">
      <span className="font-medium text-gray-900">Was this the right decision?</span>
      {answered ? (
        <>
          <Badge variant={mark === 'y' ? 'success' : 'warning'}>{mark === 'y' ? <ThumbsUp className="size-3" /> : <ThumbsDown className="size-3" />}You selected &lsquo;{mark === 'y' ? 'Yes' : 'No'}&rsquo;</Badge>
          <button onClick={() => setChanging(true)} className="cursor-pointer text-[13px] font-medium text-brand-700 hover:underline">Change selection</button>
        </>
      ) : (
        <span className="flex gap-1.5">
          <Pill on={mark === 'y'} onClick={() => pick('y')}>Yes</Pill>
          <Pill on={mark === 'n'} onClick={() => pick('n')}>No</Pill>
        </span>
      )}
      <span className="text-xs text-gray-500">Your answer is fed back to the models and kept in the audit trail.</span>
    </div>
  )
}

const STORY_TODAY = Date.UTC(2026, 11, 14)
const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function parseStay(label: string): { start: number; end: number } | null {
  const found = [...label.matchAll(/(\d{1,2})(?:\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?/g)]
  if (!found.length || /next/i.test(label)) return null
  const lastMon = found[found.length - 1][2] ?? found.find((m) => m[2])?.[2]
  if (!lastMon) return null
  const firstMon = found[0][2] ?? lastMon
  const sm = MONS.indexOf(firstMon)
  const em = MONS.indexOf(lastMon)
  const start = Date.UTC(2026, sm, Number(found[0][1]))
  const end = Date.UTC(em < sm ? 2027 : 2026, em, Number(found[found.length - 1][1]))
  return end >= start ? { start, end } : null
}

function parseRequested(text: string): number | null {
  const m = text.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/)
  return m ? Date.UTC(2026, MONS.indexOf(m[2]), Number(m[1])) : null
}

function fmtUtc(t: number) {
  const d = new Date(t)
  return `${WDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONS[d.getUTCMonth()]}`
}

/** Requested, today, and the live window on one track. Today is the story clock, Monday 14 Dec 2026. */
function LiveTrack({ c, hrs }: { c: LogicChange; hrs: number }) {
  const stay = parseStay(c.dates)
  const requested = parseRequested(c.requested) ?? STORY_TODAY
  const from = Math.min(requested, STORY_TODAY, stay?.start ?? STORY_TODAY)
  const to = Math.max(STORY_TODAY, stay?.end ?? STORY_TODAY, requested)
  const span = Math.max(to - from, 864e5)
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - from) / span) * 100))
  const days: number[] = []
  if ((to - from) / 864e5 <= 8) for (let t = from; t <= to; t += 864e5) days.push(t)
  const live = c.status === 'live'
  const wait = hrs < 48 ? `${hrs} hour${hrs === 1 ? '' : 's'}` : `${Math.round(hrs / 24)} day${Math.round(hrs / 24) === 1 ? '' : 's'}`
  const line = live
    ? `Live since ${c.liveAt}.`
    : c.status === 'processing'
      ? `Being processed.${stay ? ` Due in the live window from ${fmtUtc(stay.start)}.` : ''}`
      : c.status === 'returned' || c.status === 'rejected'
        ? (c.returnReason || 'Returned.')
        : `Waiting ${wait}.${stay ? ` Must be live by ${fmtUtc(stay.start)}.` : ''}`
  const sameDay = Math.abs(requested - STORY_TODAY) < 864e5
  return (
    <div>
      <p className="text-[13px] text-gray-700">{line}</p>
      <div className="relative mt-4 h-2 rounded-full bg-gray-200">
        {stay && <span className="absolute inset-y-0 rounded-full bg-brand-200" style={{ left: `${pct(stay.start)}%`, width: `${Math.max(pct(stay.end) - pct(stay.start), 6)}%` }} />}
        {!live && pct(STORY_TODAY) > 0 && <span className="absolute inset-y-0 left-0 rounded-full bg-amber-400" style={{ width: `${pct(STORY_TODAY)}%` }} />}
        <span className="absolute top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gray-900" style={{ left: `${pct(STORY_TODAY)}%` }} />
      </div>
      <div className="relative mt-2 h-4 text-[11px] text-gray-500">
        {!sameDay && <span className="absolute left-0">Requested</span>}
        <span className={cx('absolute font-medium text-gray-900', pct(STORY_TODAY) > 12 && '-translate-x-1/2')} style={{ left: pct(STORY_TODAY) > 12 ? `${pct(STORY_TODAY)}%` : 0 }}>{sameDay ? 'Requested · today' : 'Today'}</span>
        {stay && <span className="absolute right-0">Live window</span>}
      </div>
      {days.length > 1 && (
        <div className="mt-1 flex justify-between text-[11px] text-gray-400 tabular">
          {days.map((t) => {
            const d = new Date(t)
            return <span key={t} className={t === STORY_TODAY ? 'font-medium text-gray-900' : undefined}>{WDAYS[d.getUTCDay()]} {d.getUTCDate()}</span>
          })}
        </div>
      )}
    </div>
  )
}

type HistStep = { when: string; state: 'done' | 'now' | 'todo'; title: string; detail?: string }

function ratePair(c: LogicChange, arr?: number): [number, number] {
  const base = arr ?? 120
  const fi = codeOrder.indexOf(c.from)
  const ti = codeOrder.indexOf(c.to)
  const step = fi < 0 || ti < 0 || ti === fi || c.to === 'OFF' ? 0 : c.delta / 100 / (ti - fi)
  const price = (i: number) => Math.round(base * (1 + (i - fi) * step))
  return [fi < 0 ? base : price(fi), c.to === 'OFF' || ti < 0 ? base : price(ti)]
}

function influenceRows(c: LogicChange, conf: number): [string, string][] {
  const hotel = estateHotels.find((h) => h.name === c.hotel)
  const [fromP, toP] = ratePair(c, hotel?.arr)
  const sign = c.delta > 0 ? '+' : c.delta < 0 ? '−' : ''
  const origin = c.suggestedBy && c.suggestedBy !== 'System' ? `Suggested by ${c.suggestedBy}` : 'System recommendation'
  const rows: [string, string][] = [['Origin', `${origin}, ${conf}% model confidence`]]
  if (hotel) {
    const ahead = c.id === WEMBLEY ? 4 : (Math.abs(hash(c.id)) % 4) + 3
    const up = c.delta >= 0
    const base = up ? hotel.occ - ahead : hotel.occ + ahead
    rows.push(['On the books', `${hotel.occ}%, ${ahead} pts ${up ? 'above' : 'below'} the ${base}% forecast`])
  }
  for (const [name, value] of c.signals) rows.push([name, value])
  const median = c.id === WEMBLEY ? 178 : Math.round((hotel?.arr ?? fromP) / (1 + (hotel?.premium ?? 0) / 100))
  const gap = fromP - median
  if (gap !== 0) rows.push(['Rate vs median', `£${Math.abs(gap)} ${gap < 0 ? 'below' : 'above'} the £${median} median`])
  rows.push(['Average rate', `£${fromP} → £${toP} (${sign}${Math.abs(c.delta)}%)`])
  if (c.impact?.profpar) rows.push(['Expected revenue', c.impact.profpar])
  return rows
}

/** The full path, including steps that have not happened yet. */
function historySteps(c: LogicChange, conf: number, t: Thresholds): HistStep[] {
  const sign = c.delta > 0 ? '+' : c.delta < 0 ? '−' : ''
  const pct = `${sign}${Math.abs(c.delta)}%`
  const actor = c.suggestedBy && c.suggestedBy !== 'System' ? c.suggestedBy : 'System'
  const stay = parseStay(c.dates)
  const nights = stay ? Math.round((stay.end - stay.start) / 864e5) + 1 : undefined
  const closed = c.status === 'returned' || c.status === 'rejected'
  const auto = c.status === 'auto'
  const pmDone = auto || !!c.pmBy || c.status === 'pending_cl' || c.status === 'processing' || c.status === 'live'
  const clNeeded = !auto && (approvalNeed(c, t) === 'cl' || !!c.clBy || c.status === 'pending_cl')
  const clDone = !!c.clBy || c.status === 'processing' || c.status === 'live'
  const uploaded = auto || c.status === 'live'
  const live = auto || c.status === 'live'
  const steps: HistStep[] = [{
    when: c.requested,
    state: 'done',
    title: `${actor} · Requested pricing change`,
    detail: c.rule ? `Applied by rule: ${c.rule}` : `Recommended ${strategyLabel(c.to)} (${pct}) for ${c.dates}. Model confidence ${conf}%.`,
  }]
  if (closed) {
    steps.push({ when: 'Now', state: 'now', title: c.returnReason || 'Returned' })
    return steps
  }
  if (!auto) {
    steps.push({
      when: pmDone ? (c.pmAt || 'Approved') : 'Waiting',
      state: pmDone ? 'done' : 'now',
      title: `${c.pmBy || pmFor(c)}, Pricing manager · ${pmDone ? 'Approved' : 'Approval needed'}`,
      detail: !pmDone && Math.abs(c.delta) > t.pm ? `${pct} is over your ${t.pm}% limit.` : undefined,
    })
  }
  if (clNeeded) {
    const waiting = c.status === 'pending_cl'
    steps.push({
      when: clDone ? (c.clAt || 'Approved') : waiting ? 'Waiting' : 'Not yet',
      state: clDone ? 'done' : waiting ? 'now' : 'todo',
      title: `${c.clBy || clFor(c)}, Commercial lead · ${clDone ? 'Approved' : 'Approval needed'}`,
      detail: !clDone && Math.abs(c.delta) > t.cl ? `${pct} is over the ${t.cl}% limit.` : undefined,
    })
  }
  steps.push({
    when: uploaded ? (c.liveAt || 'Done') : c.status === 'processing' ? 'Waiting' : 'Not yet',
    state: uploaded ? 'done' : c.status === 'processing' ? 'now' : 'todo',
    title: 'Pricing Ops · Upload to ATE',
    detail: 'The approved change is uploaded to ATE.',
  })
  steps.push({
    when: live ? (c.liveAt || 'Live') : 'Not yet',
    state: live ? 'done' : 'todo',
    title: 'ATE · Live',
    detail: `Live ${c.dates}${nights ? ` (${nights} ${nights === 1 ? 'night' : 'nights'})` : ''}.`,
  })
  return steps
}

/** "08:40, Mon 14 Dec" reads as "Mon 14 Dec, 08:40". Other labels stay as written. */
function stampWhen(when: string) {
  const m = when.match(/^(\d{1,2}:\d{2}),\s*(.+)$/)
  return m ? `${m[2]}, ${m[1]}` : when
}

function ProgressHistory({ c, conf, thresholds }: { c: LogicChange; conf: number; thresholds: Thresholds }) {
  const steps = historySteps(c, conf, thresholds)
  return (
    <ol className="mt-4">
      {steps.map((s, i) => (
        <li key={i} className="grid grid-cols-[5.5rem_12px_minmax(0,1fr)] gap-x-3">
          <div className={cx('pt-0.5 text-xs leading-4', s.state === 'todo' ? 'text-gray-400' : s.state === 'now' ? 'font-medium text-amber-700' : 'text-gray-500')}>{stampWhen(s.when)}</div>
          <div className="relative flex justify-center">
            {i < steps.length - 1 && <span className="absolute top-2.5 bottom-0 w-px bg-gray-200" />}
            <span className={cx('relative z-10 mt-1 size-2.5 rounded-full border-2', s.state === 'done' ? 'border-brand-600 bg-brand-600' : s.state === 'now' ? 'border-amber-500 bg-amber-400' : 'border-gray-300 bg-surface')} />
          </div>
          <div className="pb-4">
            <div className={cx('text-[13px]', s.state === 'todo' ? 'text-gray-400' : 'font-semibold text-gray-900')}>{s.title}</div>
            {s.detail && <div className={cx('mt-0.5 text-[13px]', s.state === 'todo' ? 'text-gray-400' : 'text-gray-500')}>{s.detail}</div>}
          </div>
        </li>
      ))}
    </ol>
  )
}

/* ------------------------- Shared: tracking, history ------------------------ */

export function TrackControl({ c, st, set, notify, inline }: P & { c: LogicChange; notify: (m: string) => void; inline?: boolean }) {
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState(14)
  const tracked = st.tracked[c.id]
  const due = st.clock === '14d' && (c.id === WEMBLEY || c.id === ABERDEEN)
  const stop = () => { const n = { ...st.tracked }; delete n[c.id]; set({ tracked: n }); notify('Stopped tracking') }
  const start = () => { set({ tracked: { ...st.tracked, [c.id]: days } }); setOpen(false); notify(`Tracking. Reminder in ${days} days.`) }
  if (inline) {
    if (tracked != null) return <Button size="sm" variant="ghost" icon={<Radio />} onClick={stop}>{due ? 'Reminder due' : 'Stop tracking'}</Button>
    if (open) {
      return (
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-gray-500">Remind me in</span>
          {[3, 7, 14, 30].map((d) => <Pill key={d} on={days === d} onClick={() => setDays(d)}>{d} days</Pill>)}
          <Button size="sm" onClick={start}>Track</Button>
        </span>
      )
    }
    return <Button size="sm" variant="outline" icon={<Radio />} onClick={() => setOpen(true)}>Track change</Button>
  }
  if (tracked != null) {
    return (
      <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-sky-900"><Radio className="size-4" />Tracking this pricing change</div>
        <div className="mt-1 text-[12.5px] text-gray-700">{due ? `Your ${tracked}-day reminder is due today.` : `Reminder in ${tracked} days to review the impact.`}</div>
        <Button size="sm" variant="ghost" className="mt-2" onClick={stop}>Stop tracking</Button>
      </div>
    )
  }
  return (
    <div className="rounded-xl border border-gray-200 bg-surface p-4">
      <div className="text-[13px] font-semibold text-gray-900">Track this pricing change</div>
      {open ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-gray-500">Remind me in</span>
          {[3, 7, 14, 30].map((d) => <Pill key={d} on={days === d} onClick={() => setDays(d)}>{d} days</Pill>)}
          <Button size="sm" onClick={start}>Track</Button>
        </div>
      ) : (
        <Button size="sm" variant="outline" className="mt-3" icon={<Radio />} onClick={() => setOpen(true)}>Track pricing change</Button>
      )}
    </div>
  )
}

export function timelineItems(c: LogicChange): [string, string, boolean][] {
  const built = c.id === ABERDEEN || c.id.startsWith('ws-')
  const items: [string, string, boolean][] = [[c.requested, c.rule ? `Applied by rule: ${c.rule}` : built ? `Change built in Workspace by ${c.suggestedBy}` : 'Pricing change requested by system', true]]
  if (c.pmBy) items.push([c.pmAt || '', built ? `Submitted for approval by ${c.pmBy}` : `Pricing change suggested by ${c.pmBy}${c.pmReason ? ` · reason: ${c.pmReason}` : ''}`, true])
  if (c.revisedBy) items.push(['', `Revised as version ${c.version} by ${c.revisedBy}`, true])
  if (c.urgent) items.push(['', `Marked urgent: push notification sent to ${clFor(c)}`, true])
  if (c.clBy) items.push([c.clAt || '', `Pricing change approved by ${c.clBy}`, true])
  if (c.status === 'processing') items.push(['Now', 'Pricing change being processed', false])
  if (c.liveAt) items.push([c.liveAt, 'Pricing change live', true])
  if (c.status === 'rejected' || c.status === 'returned') items.push(['Now', c.returnReason || 'Rejected', true])
  if (c.status === 'pending') items.push(['', `Awaiting ${pmFor(c)}`, false])
  if (c.status === 'pending_cl') items.push(['', `Awaiting ${clFor(c)} · notified by email and Teams`, false])
  return items
}

export function Timeline({ c }: { c: LogicChange }) {
  const items = timelineItems(c)
  return (
    <ol className="mt-3">
      {items.map(([time, text, done], i) => (
        <li key={i} className="relative flex gap-3 pb-3 last:pb-0">
          {i < items.length - 1 && <span className="absolute top-4 left-[5px] h-full w-px bg-gray-200" />}
          <span className={cx('relative mt-1 size-[11px] flex-none rounded-full border-2', done ? 'border-brand-600 bg-brand-600' : 'border-gray-300 bg-surface')} />
          <span className="flex flex-1 flex-wrap justify-between gap-x-4 text-[13px]"><span className={done ? 'text-gray-800' : 'text-gray-500'}>{text}</span><span className="text-xs text-gray-500 tabular">{time}</span></span>
        </li>
      ))}
    </ol>
  )
}

/* --------------------------------- Outcome --------------------------------- */

type OutcomeData = { title: string; summary: string; metrics: [string, string, string][]; chart: { label: string; labels: string[]; actual: number[]; without: number[]; fmt: (v: number) => string } }

const outcomes: Record<string, OutcomeData> = {
  [WEMBLEY]: {
    title: 'The price change is having the desired effect',
    summary: 'Rate rose 22% on the event nights while occupancy held at 97%, one point above forecast. Revenue is £52k ahead of the no-change baseline, above the £48k expected at approval.',
    metrics: [['Occupancy', '97%', '+1 pt vs forecast'], ['ARR', '£167', '+22% vs before'], ['RevPAR, event nights', '£166', '+£32 vs no change'], ['Revenue impact', '+£52k', 'vs +£48k expected']],
    chart: { label: 'RevPAR per night', labels: ['16', '17', '18', '19', '20', '21', '22'].map((d) => `${d} Dec`), actual: [104, 109, 162, 171, 166, 112, 101], without: [102, 107, 131, 138, 134, 110, 100], fmt: (v) => `£${v}` },
  },
  [ABERDEEN]: {
    title: 'The change is on track to close the gap',
    summary: 'Occupancy is up 9 points after 14 days, inside the range expected, and the RevPAR gap to plan has narrowed from −12.4% to −5.8%. Midweek nights responded most to the offer.',
    metrics: [['Occupancy', '66%', '+9 pts since change'], ['ARR', '£75', '−13% as intended'], ['RevPAR', '£50', '+£1 vs no change'], ['RevPAR vs plan', '−5.8%', 'from −12.4%']],
    chart: { label: 'Occupancy per week', labels: ['Wk 47', 'Wk 48', 'Wk 49', 'Wk 50', 'Wk 51', 'Wk 52'], actual: [58, 57, 56, 57, 64, 68], without: [58, 57, 56, 57, 58, 58], fmt: (v) => `${v}%` },
  },
}

function Outcome({ o }: { o: OutcomeData }) {
  return (
    <div>
      <div>
        <div className="eyebrow !text-emerald-700">Updated after 14 days</div>
        <h3 className="mt-1 text-[19px] font-semibold tracking-tight text-gray-900">{o.title}</h3>
        <p className="mt-1 max-w-[70ch] text-[13px] text-gray-600">{o.summary}</p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {o.metrics.map(([k, v, d]) => (
          <div key={k} className="rounded-xl border border-gray-200 p-4"><Sub>{k}</Sub><div className="mt-1 text-[22px] font-semibold tracking-tight text-gray-900 tabular">{v}</div><div className="text-xs font-medium text-positive">{d}</div></div>
        ))}
      </div>
      <div className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><b className="text-sm font-semibold text-gray-900">{o.chart.label}</b><span className="flex gap-3 text-gray-500"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-gray-300" />Without change (modelled)</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-emerald-500" />Actual</span></span></div>
        <div className="mt-3 h-44"><Columns data={o.chart.actual} compare={o.chart.without} labels={o.chart.labels} tone="bg-emerald-500" soft="bg-emerald-500" fmt={o.chart.fmt} /></div>
      </div>
    </div>
  )
}
