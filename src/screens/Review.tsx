import { useState, type ReactNode } from 'react'
import { ArrowRight, Check, Search, X, CircleCheck, Download, Loader2, Radio, ThumbsDown, ThumbsUp, TriangleAlert, Undo2 } from 'lucide-react'
import { strategyLabel, type AppState, type SetState } from '../data'
import { awaitingText, ABERDEEN, intentShort, objectives, approvalNeed, clFor, effStatus, inPortfolio, pmFor, who, WEMBLEY, type Clock, type LogicChange } from '../flow'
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
  const shown = dated.filter((c) => groups[status](c) && (!trackedOnly || groups.tracked(c)) && (!q || `${c.hotel} ${c.event}`.toLowerCase().includes(q.toLowerCase())))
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
                <div className="mt-0.5 truncate text-xs text-gray-500">{c.event}</div>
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
  const stop = () => { const n = { ...st.tracked }; delete n[c.id]; set({ tracked: n }); notify('Stopped tracking') }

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
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-gray-500">
              <Badge variant={statusTone(c)} dot>{statusLabel(c, st.persona)}</Badge>
              {!!c.version && c.version > 1 && <Badge variant="info">Version {c.version}</Badge>}
              <span className="font-medium text-gray-800">{c.hotel}, {c.region}</span>
              <span className="text-gray-300">·</span>
              <span>{c.dates}</span>
            </div>
            <h2 className="mt-3 text-[22px] leading-snug font-semibold tracking-tight text-gray-900">{c.event}</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-gray-900"><StrategyTag code={c.from} /><span className="text-gray-400">→</span><StrategyTag code={c.to} /><b className="ml-2 font-semibold tabular">{c.delta > 0 ? '+' : c.delta < 0 ? '−' : ''}{Math.abs(c.delta)}%</b></div>
          </div>
          <div className="flex gap-2">
            {canWithdraw && <Button variant="outline" size="sm" icon={<Undo2 />} onClick={withdraw}>Cancel request</Button>}
            <Button variant="ghost" size="sm" icon={<Download />} onClick={download}>Audit trail</Button>
          </div>
        </div>
        <Steps c={c} />
        {(c.status === 'returned' || c.status === 'rejected') && <div className="mt-4 rounded-lg bg-gray-50 px-4 py-3 text-[13px] text-gray-700">{c.returnReason || 'Rejected'}. The creator has been notified.</div>}
        {c.status === 'live' && <div className="mt-4 flex items-center gap-2 text-[13px] text-emerald-800"><CircleCheck className="size-4" />Confirmed live in RMS and Opera · {c.liveAt}</div>}
      </Card>

      {c.intent && (
        <Card className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[17px] font-semibold text-gray-900">Intent vs result</h3>
              <div className="mt-0.5 text-[13px] text-gray-500">{objectives[c.intent.objective].label}</div>
            </div>
            <Badge variant={verdictTone[vd.v]} dot>{vd.v}</Badge>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            <Box label="Intended">
              <b className="font-semibold">{intentShort(c.intent)}</b>
              {c.intent.guardrail !== 'None' && <div className="mt-1 text-[13px] font-normal text-gray-700">Guardrail: {c.intent.guardrail.charAt(0).toLowerCase() + c.intent.guardrail.slice(1)}</div>}
              <div className="mt-1 text-xs font-normal text-gray-500">vs {c.intent.baseline.toLowerCase()} · {c.intent.window}</div>
            </Box>
            <Box label="Result so far"><span className="flex items-start gap-2"><span className={cx('mt-1.5 size-2.5 flex-none rounded-full', ragDot[vd.rag])} />{vd.result}</span></Box>
            <Box label="Recommended vs actioned">{c.version && c.version > 1 ? `Engine recommended a different option; actioned version ${c.version} (${strategyLabel(c.to)})` : `Actioned as recommended (${strategyLabel(c.to)})`}</Box>
          </div>
          {c.status === 'live' && (
            <RightDecision key={c.id} id={c.id} st={st} set={set} />
          )}
          {review && (
            <div className={cx('mt-4 flex flex-wrap items-center gap-3 rounded-xl border p-4 text-[13px]', vd.rag === 'red' ? 'border-red-200 bg-red-50/60 text-red-900' : 'border-amber-200 bg-amber-50/60 text-amber-900')}>
              <TriangleAlert className={cx('size-4 flex-none', vd.rag === 'red' ? 'text-red-600' : 'text-amber-600')} />
              <span className="flex-1"><b className="font-semibold">Underperforming against intent.</b> A strategy review was created automatically for {review.owner} ({review.created.split(' · ')[1]}).</span>
              <Button size="sm" onClick={model} iconRight={<ArrowRight />}>Adjust strategy</Button>
            </div>
          )}
        </Card>
      )}

      {outcome && <Outcome o={outcome} onStop={stop} tracked={st.tracked[c.id] != null} />}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <div className="text-[15px] font-semibold text-gray-900">History</div>
          <Timeline c={c} />
        </Card>
        <TrackControl c={c} st={st} set={set} notify={notify} />
      </div>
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

function Box({ label, children }: { label: string; children: ReactNode }) {
  return <div className="rounded-xl border border-gray-200 p-4"><Sub>{label}</Sub><div className="mt-1 text-[13.5px] font-medium text-gray-900">{children}</div></div>
}

function Steps({ c }: { c: LogicChange }) {
  const needCl = c.status === 'pending_cl' || !!c.clBy || approvalNeed(c, { pm: 10, cl: 15, pmGbp: 12, clGbp: 20 }) !== 'none'
  const closed = c.status === 'returned' || c.status === 'rejected'
  const live = c.status === 'live'
  const steps: { l: string; who: string; state: 'done' | 'now' | 'todo' | 'skip' }[] = [
    { l: 'Suggested', who: `${c.suggestedBy || 'System'} · ${c.requested}`, state: 'done' },
    { l: 'Pricing manager', who: c.pmBy ? `${c.pmBy} · ${c.pmAt}` : `Next: ${pmFor(c)}`, state: c.pmBy ? 'done' : c.status === 'pending' ? 'now' : 'todo' },
    { l: 'Commercial lead', who: !needCl ? 'Not required' : c.clBy ? `${c.clBy} · ${c.clAt}` : `Next: ${clFor(c)}`, state: !needCl ? 'skip' : c.clBy ? 'done' : c.status === 'pending_cl' ? 'now' : 'todo' },
    { l: 'Being processed', who: c.status === 'processing' ? 'In progress' : live ? 'Done' : '', state: live ? 'done' : c.status === 'processing' ? 'now' : 'todo' },
    { l: 'Live', who: c.liveAt || '', state: live ? 'done' : 'todo' },
  ]
  if (closed) steps.forEach((s, i) => { if (i > 0 && s.state === 'now') s.state = 'todo' })
  return (
    <ol className="mt-6 grid grid-cols-5 gap-2">
      {steps.map((s) => (
        <li key={s.l} className="min-w-0">
          <div className={cx('h-1.5 rounded-full', s.state === 'done' ? 'bg-brand-600' : s.state === 'now' ? 'bg-amber-400' : s.state === 'skip' ? 'bg-gray-100' : 'bg-gray-200')} />
          <div className={cx('mt-2 flex items-center gap-1.5 text-[13px] font-semibold', s.state === 'todo' || s.state === 'skip' ? 'text-gray-400' : 'text-gray-900')}>
            {s.state === 'now' && s.l === 'Being processed' ? <Loader2 className="size-3.5 animate-spin text-brand-600" /> : s.state === 'done' ? <Check className="size-3.5 text-brand-600" /> : null}
            {s.l}
          </div>
          <div className={cx('mt-0.5 truncate text-xs', s.state === 'now' ? 'font-medium text-amber-700' : 'text-gray-500')} title={s.who}>{s.who}</div>
        </li>
      ))}
    </ol>
  )
}

/* ------------------------- Shared: tracking, history ------------------------ */

export function TrackControl({ c, st, set, notify }: P & { c: LogicChange; notify: (m: string) => void }) {
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState(14)
  const tracked = st.tracked[c.id]
  const due = st.clock === '14d' && (c.id === WEMBLEY || c.id === ABERDEEN)
  if (tracked != null) {
    return (
      <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-sky-900"><Radio className="size-4" />Tracking this pricing change</div>
        <div className="mt-1 text-[12.5px] text-gray-700">{due ? `Your ${tracked}-day reminder is due today.` : `Reminder in ${tracked} days to review the impact.`}</div>
        <Button size="sm" variant="ghost" className="mt-2" onClick={() => { const n = { ...st.tracked }; delete n[c.id]; set({ tracked: n }); notify('Stopped tracking') }}>Stop tracking</Button>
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
          <Button size="sm" onClick={() => { set({ tracked: { ...st.tracked, [c.id]: days } }); notify(`Tracking. Reminder in ${days} days.`) }}>Track</Button>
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

function Outcome({ o, onStop, tracked }: { o: OutcomeData; onStop: () => void; tracked: boolean }) {
  return (
    <Card className="border-emerald-200 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="eyebrow !text-emerald-700">Updated after 14 days</div>
          <h3 className="mt-1 text-[19px] font-semibold tracking-tight text-gray-900">{o.title}</h3>
          <p className="mt-1 max-w-[70ch] text-[13px] text-gray-600">{o.summary}</p>
        </div>
        {tracked && <Button variant="outline" onClick={onStop}>Stop tracking</Button>}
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
    </Card>
  )
}
