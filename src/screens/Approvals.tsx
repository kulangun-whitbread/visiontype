import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpRight, Ban, BellRing, Building2, CalendarDays, ChevronDown, ChevronRight, Info, Check, Search, CircleCheck, Gauge, History, Link2, Loader2, Lock, Radio, ShieldAlert, SlidersHorizontal, Sparkles, TrendingUp, TriangleAlert, Undo2, X } from 'lucide-react'
import { codeOrder, strategyLabel, type AppState, type Code, type SetState } from '../data'
import { awaitingText, approvalNeed, channels, clFor, effStatus, estateHotels, hash, inPortfolio, isMine, models, openHours, overBy, portfolioOf, regionImpact, scopeOf, who, recentMoves, sortChanges, WEMBLEY, type LogicChange, type LStatus, type Thresholds } from '../flow'
import { periodMatchesLabel } from '../period'
import PeriodPicker from '../components/PeriodPicker'
import { Badge, Button, Card, Pill, Segments, Sub, Tabs, Toggle, cx, inputCls } from '../components/ui'
import { IntentStrip } from '../components/Intent'
import { Columns } from '../components/charts'
import { Timeline, TrackControl } from './Review'
import StatusMenu from '../components/StatusMenu'
type P = { st: AppState; set: SetState }

const statusMeta: Record<LStatus, [string, 'warning' | 'info' | 'brand' | 'success' | 'destructive' | 'neutral']> = {
  pending: ['Awaiting pricing manager', 'warning'],
  pending_cl: ['Awaiting commercial lead', 'info'],
  processing: ['Pricing change being processed', 'brand'],
  live: ['Pricing change live', 'success'],
  rejected: ['Rejected', 'destructive'],
  returned: ['Returned to draft', 'neutral'],
  auto: ['Auto-applied', 'neutral'],
}

const stamp = (st: AppState, time: string) => `${time}, ${st.clock === '14d' ? 'Mon 28 Dec' : 'Mon 14 Dec'}`

/** Who sees what in the Decisions list: shared by the filter and the summary figures. */
function decisionGroups(st: AppState) {
  const t = st.thresholds
  const groups: Record<AppState['lfilter'], (c: LogicChange) => boolean> = {
    mine: (c) => isMine(c, st.persona, t),
    others: (c) => (st.persona === 'pm' ? ['pending_cl', 'processing'].includes(c.status) : effStatus(c, t) === 'pending'),
    tracked: (c) => st.tracked[c.id] != null,
    auto: (c) => effStatus(c, t) === 'auto',
    all: (c) => !['auto', 'live'].includes(effStatus(c, t)),
  }
  const labels: [AppState['lfilter'], string, string][] = [['all', 'All open', 'Open'], ['mine', 'Needs my approval', 'Open'], ['others', st.persona === 'pm' ? 'Waiting for others' : 'With pricing managers', 'Open'], ['auto', 'Resolved by engine', 'Closed']]
  return { groups, labels }
}

/** Read-only summary of the Decisions statuses, shown beside the page heading. */
export function DecisionStats({ st }: { st: AppState }) {
  const { groups, labels } = decisionGroups(st)
  const list = st.lchanges.filter((c) => inPortfolio(c, st.portfolio))
  return (
    <dl className="flex items-center divide-x divide-gray-200">
      {labels.filter(([k]) => k !== 'all').map(([k, l]) => {
        const n = list.filter(groups[k]).length
        return (
          <div key={k} className="px-5 first:pl-0 last:pr-0">
            <dd className={cx('text-[22px] leading-none font-semibold tracking-tight tabular', k === 'mine' && n ? 'text-red-600' : 'text-gray-900')}>{n}</dd>
            <dt className="mt-1 text-xs text-gray-500">{l}</dt>
          </div>
        )
      })}
    </dl>
  )
}

/** Hotels the event touches, opened as a Workspace selection rather than a scenario. */
function openImpacted(st: AppState, set: SetState, c: LogicChange) {
  const known = new Set(estateHotels.map((h) => h.name))
  const named = nearbyCluster(c).map((h) => h.name).filter((n) => known.has(n))
  const extra = estateHotels.filter((h) => h.region === c.region && !named.includes(h.name)).slice(0, Math.max(0, 6 - named.length)).map((h) => h.name)
  const names = [...new Set([...(known.has(c.hotel) ? [c.hotel] : []), ...named, ...extra])]
  const hotel = estateHotels.find((h) => h.name === c.hotel)
  set({
    screen: 'workspace',
    wsMode: 'explore',
    reviseOf: null,
    wsHotel: c.hotel,
    wsPicked: names,
    wsScope: names.length >= 2 ? [] : hotel ? scopeOf(hotel) : [],
    wsReturn: { screen: 'approvals', selL: c.id },
    wsFilter: { ...st.wsFilter, view: null, q: '', stats: [], tiers: [], segments: [], countries: [], regions: [], cities: [] },
  })
}

export default function Approvals({ st, set }: P) {
  const t = st.thresholds
  const me = who(st)
  const [period, setPeriod] = useState('')
  const list = st.lchanges.filter((c) => inPortfolio(c, st.portfolio) && periodMatchesLabel(period, c.dates))
  const { groups, labels } = decisionGroups(st)
  const [q, setQ] = useState('')
  const resolvedTab = st.lfilter === 'auto'
  const sorted = sortChanges(list.filter((c) => groups[st.lfilter](c) && (!q || `${c.hotel} ${c.event}`.toLowerCase().includes(q.toLowerCase()))), st.lsort, st.clock)
  // In the resolved list, "time" means most recent first.
  const shown = resolvedTab && st.lsort === 'time' ? sorted.reverse() : sorted
  const sel = shown.find((c) => c.id === st.selL) || shown[0]
  const resolved = st.lfilter === 'auto'
  const nAuto = list.filter(groups.auto).length
  const mineList = list.filter(groups.mine)
  const auto24 = Math.round(recentMoves.filter((m) => approvalNeed(m, t) === 'none').length / 17)
  const stake = mineList.reduce((s, c) => s + (parseFloat(c.impact.profpar.replace(/[^0-9.]/g, '')) || 0), 0)
  const pf = portfolioOf(st.portfolio)

  return (
    <div className="flex flex-col gap-5">
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
      <Card className="flex flex-col lg:sticky lg:top-0 lg:max-h-[calc(100vh-220px)]">
        <div className="flex-none border-b border-gray-200 p-3">
          <label className="mb-3 flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-surface px-2.5 text-gray-400 focus-within:border-brand-400">
            <Search className="size-4 flex-none" />
            <input aria-label="Search decisions" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search hotel or change" className="min-w-0 flex-1 bg-transparent text-[13px] text-gray-900 outline-none placeholder:text-gray-400" />
            {q && <button aria-label="Clear search" onClick={() => setQ('')} className="cursor-pointer text-gray-400 hover:text-gray-700"><X className="size-4" /></button>}
          </label>
          <div className="mb-3 py-1">
            <StatusMenu<AppState['lfilter']> urgentKey="mine" value={st.lfilter} emphasise options={labels.map(([k, l, g]) => ({ k, l, g, n: list.filter(groups[k]).length }))} onChange={(k) => set({ lfilter: k, ...(k === 'auto' ? { selL: sortChanges(list.filter(groups.auto), 'time', st.clock).reverse()[0]?.id ?? st.selL } : {}) })} />
          </div>
          <div className="mb-3">
            <div className="eyebrow mb-1.5">Planning period</div>
            <PeriodPicker value={period} onChange={setPeriod} />
          </div>
          <label className="flex flex-col items-start gap-1.5">
            <span className="eyebrow">Sort by</span>
            <span className="relative w-full">
              <select value={st.lsort} onChange={(e) => set({ lsort: e.target.value as AppState['lsort'] })} className="h-9 w-full cursor-pointer appearance-none rounded-lg border border-gray-200 bg-surface px-2.5 pr-9 text-[13px] font-medium text-gray-800">
                <option value="delta">Largest price change</option>
                <option value="time">{resolved ? 'Most recent' : 'Longest waiting'}</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-gray-400" />
            </span>
          </label>
        </div>
        <div className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto">
          {shown.length === 0 && <div className="px-4 py-10 text-center text-sm text-gray-500">Nothing here.</div>}
          {shown.map((c) => {
            const on = sel?.id === c.id
            const es = effStatus(c, t)
            const move = dialMove(c)
            return (
              <button key={c.id} onClick={() => set({ selL: c.id, approveOpen: false })} className={cx('block w-full cursor-pointer px-4 py-3 text-left transition-colors', on ? 'bg-brand-50/70 shadow-[inset_3px_0_0_var(--color-brand-600)]' : 'hover:bg-gray-50')}>
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-gray-900"><span className="min-w-0 truncate" title={eventTitle(c)}>{eventTitle(c)}</span>{c.urgent && <BellRing className="size-3.5 flex-none text-red-500" />}</span>
                    <span className="mt-0.5 block truncate text-xs text-gray-500">{c.hotel}</span>
                    <span className="mt-1 block text-[11px] text-gray-500 tabular">{es === 'auto' ? c.requested : timeWaiting(c, st.clock)}</span>
                  </span>
                  <span className="flex-none pt-0.5 text-right">
                    <span className="flex items-center justify-end gap-1 text-[13px] font-semibold text-gray-900">
                      {move.dir === 'up' ? <ArrowUp className="size-3.5" /> : move.dir === 'down' ? <ArrowDown className="size-3.5" /> : null}
                      {move.label}
                    </span>
                    {move.steps > 0 && <span className="mt-0.5 block text-xs text-gray-500 tabular">{move.steps} {move.steps === 1 ? 'step' : 'steps'}</span>}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </Card>
      {sel ? <Detail key={sel.id} c={sel} st={st} set={set} meName={me.name} /> : <Card className="p-10 text-center text-sm text-gray-500">Select a pricing change.</Card>}
      {st.approveOpen && sel && <ApproveDialog c={sel} st={st} set={set} />}
    </div>
    </div>
  )
}


function eventTitle(c: LogicChange) {
  if (c.id === WEMBLEY) return 'Event announcement at Wembley Stadium'
  return c.event.split(':')[0].trim()
}

function timeWaiting(c: LogicChange, clock: AppState['clock']) {
  const hrs = openHours(c, clock)
  return `Waiting ${hrs}hr${hrs === 1 ? '' : 's'}`
}

/** Steps between the current code and the proposed code on the strategy ladder. */
function dialMove(c: LogicChange): { dir: 'up' | 'down' | 'hold' | 'off'; steps: number; label: string } {
  if (c.removal || c.to === 'OFF') return { dir: 'off', steps: 0, label: 'Off sale' }
  const from = codeOrder.indexOf(c.from)
  const to = codeOrder.indexOf(c.to)
  if (from < 0 || to < 0 || to === from) return { dir: 'hold', steps: 0, label: 'Hold' }
  const up = to > from
  return { dir: up ? 'up' : 'down', steps: Math.abs(to - from), label: up ? 'Dial up' : 'Dial down' }
}

function StatusDot({ s }: { s: LStatus }) {
  const tone = { pending: 'bg-amber-400', pending_cl: 'bg-sky-500', processing: 'bg-brand-500', live: 'bg-emerald-500', rejected: 'bg-red-500', returned: 'bg-gray-400', auto: 'bg-gray-300' }[s]
  return <span title={statusMeta[s][0]} className={cx('block size-2 rounded-full', tone)} />
}

function update(st: AppState, set: SetState, id: string, p: Partial<LogicChange>, extra: Partial<AppState> = {}) {
  set({ lchanges: st.lchanges.map((c) => (c.id === id ? { ...c, ...p } : c)), ...extra })
}

function ladderPrices(c: LogicChange) {
  const base = estateHotels.find((h) => h.name === c.hotel)?.arr ?? 120
  const fi = codeOrder.indexOf(c.from), ti = codeOrder.indexOf(c.to)
  const step = ti === fi || c.to === 'OFF' ? 0.06 : c.delta / 100 / (ti - fi)
  return codeOrder.slice(0, 6).map((code, i) => ({ code, price: Math.round(base * (1 + (i - fi) * step)) }))
}

/** Nights in a date label like "Fri 18 – Sun 20 Dec" or "1–3 Dec". Undefined when it is not a date range. */
function nightsIn(label: string): number | undefined {
  const mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const found = [...label.matchAll(/(\d{1,2})(?:\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?/g)]
  if (!found.length || /next/i.test(label)) return undefined
  const first = found[0], last = found[found.length - 1]
  const lastMon = last[2] ?? found.find((m) => m[2])?.[2]
  if (!lastMon) return undefined
  const firstMon = first[2] ?? lastMon
  const d = (day: string, mon: string) => Date.UTC(2026, mons.indexOf(mon), Number(day))
  const n = Math.round((d(last[1], lastMon) - d(first[1], firstMon)) / 864e5) + 1
  return n > 0 && n < 32 ? n : undefined
}

/** Splits "96% (−1 pt)", "+£6k over 2 nights" or "+8 pts to 69%" into a headline figure and a short note. */
const splitParen = (v: string): [string, string | undefined] => {
  const to = v.match(/^(.*?)\s+to\s+(\d+%)$/)
  if (to) return [to[2], `${to[1]} vs no change`]
  const over = v.match(/^(.*?)\s+over\s+(.*)$/)
  if (over) return [over[1], over[2]]
  const m = v.match(/^(.*?)\s*\((.*)\)$/)
  return m ? [m[1], m[2]] : [v, undefined]
}

function Tile({ label, value, sub, tone, subTone }: { label: React.ReactNode; value: React.ReactNode; sub?: string; tone?: string; subTone?: string }) {
  return (
    <div className="rounded-xl bg-gray-50 p-4">
      <div className="text-[13px] text-gray-600">{label}</div>
      <div className={cx('mt-1 text-[24px] leading-tight font-semibold tracking-tight tabular', tone ?? 'text-gray-900')}>{value}</div>
      {sub && <div className={cx('mt-0.5 text-[13px] leading-snug', subTone ?? 'text-gray-600')}>{sub}</div>}
    </div>
  )
}

function Accordion({ title, meta, first, startOpen, children }: { title: string; meta?: string; first?: boolean; startOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(!!startOpen)
  return (
    <details open={open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)} className={cx('group', !first && 'border-t border-gray-200 first:border-t-0')}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-[15px] font-semibold text-gray-900 hover:text-brand-700 [&::-webkit-details-marker]:hidden">
        <span>{title}{meta && <span className="ml-1.5 font-normal text-gray-500">{meta}</span>}</span>
        <ChevronDown className="size-4 flex-none text-gray-500 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  )
}

function Detail({ c, st, set, meName }: P & { c: LogicChange; meName: string }) {
  const [toast, setToast] = useState('')
  const [removing, setRemoving] = useState(false)
  const [nearbyOpen, setNearbyOpen] = useState(false)
  const [includeNearby, setIncludeNearby] = useState(true)
  const t = st.thresholds
  const es = effStatus(c, t)
  const mine = isMine(c, st.persona, t)
  const o = overBy(c, t)
  const cl = clFor(c)
  const need = approvalNeed(c, t)
  const ladder = ladderPrices(c)
  const fromP = ladder.find((p) => p.code === c.from)?.price ?? 0
  const toP = c.to === 'OFF' ? fromP : ladder.find((p) => p.code === c.to)?.price ?? 0
  const tracked = st.tracked[c.id]
  const story = st.journey === 2
  const notify = (m: string) => { setToast(m); window.setTimeout(() => setToast(''), 3200) }

  const approveCL = () => update(st, set, c.id, { status: 'processing', clBy: who(st, 'cl').name, clAt: stamp(st, '10:51') })
  const [rejecting, setRejecting] = useState(false)
  const reject = () => setRejecting(true)
  const withdraw = () => update(st, set, c.id, { status: 'pending', pmBy: undefined, pmAt: undefined, pmReason: undefined, suggestedBy: 'System', urgent: false })
  const copyLink = () => {
    const url = `${window.location.origin}${window.location.pathname}?change=${c.id}`
    navigator.clipboard?.writeText(url).catch(() => {})
    notify('Link to this change copied')
  }

  const ahead = c.id === WEMBLEY ? 4 : (hash(c.id) % 4) + 3
  const visitMult = c.signals.find(([k]) => /search/i.test(k))?.[1].match(/[\d.]+\s*[×x]\s*normal/i)?.[0].replace(/\s+/g, '').replace(/normal/i, ' normal') ?? 'Above normal'
  const occTo = Math.min(100, estateHotels.find((h) => h.name === c.hotel)?.occ ?? 90)
  const occFrom = c.delta >= 0 ? occTo - ahead : occTo + ahead
  const up = c.delta >= 0
  const auto = es === 'auto'
  const hotel = estateHotels.find((h) => h.name === c.hotel)
  const median = c.id === WEMBLEY ? 178 : Math.round((hotel?.arr ?? fromP) / (1 + (hotel?.premium ?? 0) / 100))
  const compPct = c.id === WEMBLEY ? 26 : Math.max(3, Math.round(Math.abs(c.delta) * 0.9))
  const gapMkt = fromP - median
  const nights = nightsIn(c.dates)
  const brief = buildProposalBrief(c, fromP, toP)
  const shown = brief.central
  const [revenueV] = splitParen(shown.profpar)
  const [occV, occS] = splitParen(shown.occ)

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {toast && <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-medium text-emerald-800"><Check className="size-4" />{toast}</div>}

      <Card>
        {mine && <ActionArea onRemove={() => setRemoving(true)} c={c} st={st} set={set} es={es} mine={mine} need={need} notify={notify} approveCL={approveCL} reject={reject} withdraw={withdraw} story={story} />}
        <div className="flex flex-col gap-7 p-6">
        <ApprovalBanner c={c} es={es} t={t} need={need} o={o} cl={cl} />

        <section>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-[22px] leading-snug font-semibold tracking-tight text-gray-900">{c.event}</h2>
              {(c.urgent || tracked != null) && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {c.urgent && <Badge variant="destructive"><BellRing className="size-3" />Urgent</Badge>}
                  {tracked != null && <Badge variant="info"><Radio className="size-3" />Tracked</Badge>}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {!mine && !c.removal && !auto && <Button variant="ghost" size="sm" icon={<Ban />} onClick={() => setRemoving(true)}>Withdraw hotel</Button>}
              <Button variant="ghost" size="sm" icon={<Link2 />} onClick={copyLink}>Copy link</Button>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border border-brand-200 bg-brand-50 px-5 py-4">
          <div className="flex items-center gap-4">
            <span className="flex size-11 flex-none items-center justify-center rounded-full bg-brand-600 text-white"><CalendarDays className="size-5" /></span>
            <div>
              <div className="eyebrow !text-brand-700">Site nights affected</div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[22px] leading-tight font-semibold tracking-tight text-gray-900">{c.dates.replace(/\s*[–-]\s*/, ' – ')}</span>
                {nights != null && <span className="rounded-full border border-gray-200 bg-surface px-3 py-0.5 text-[13px] font-medium text-gray-900 tabular">{nights} {nights === 1 ? 'night' : 'nights'}</span>}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end gap-2 text-[15px] font-semibold text-gray-900"><Building2 className="size-4 text-gray-500" />{c.hotel}</div>
            <div className="text-[13px] text-gray-500">{auto ? c.requested : timeWaiting(c, st.clock)}</div>
          </div>
        </div>

        {c.removal ? <RemovalSummary c={c} /> : (
          <div className="-mt-2 border-b border-gray-200">
            <section className="pt-4">
              <h3 className="text-[15px] font-semibold text-gray-900">Why this was flagged</h3>
              <div className="pt-3 pb-6">
                <Flagged c={c} visitMult={visitMult} occTo={occTo} ahead={ahead} up={up} occFrom={occFrom} compPct={compPct} median={median} gapMkt={gapMkt} />
              </div>
            </section>
            <section className="border-t border-gray-200 pt-4">
              <h3 className="text-[15px] font-semibold text-gray-900">Recommended</h3>
              <div className="pt-3 pb-6">
                <Recommend c={c} brief={brief} fromP={fromP} toP={toP} includeNearby={includeNearby} onInclude={() => setIncludeNearby((v) => !v)} onNearby={() => setNearbyOpen(true)} />
              </div>
            </section>
            <Accordion title="What to expect">
              <Expect c={c} brief={brief} shown={shown} fromP={fromP} toP={toP} revenueV={revenueV} occV={occV} occS={occS} />
            </Accordion>
          </div>
        )}

        <div className="-mt-2 border-b border-gray-200">
          <Accordion title="History" first={auto || c.removal}>
            <Timeline c={c} />
          </Accordion>
        </div>
        {nearbyOpen && !c.removal && <NearbyPane c={c} onClose={() => setNearbyOpen(false)} />}

        {!mine && <ActionArea onRemove={() => setRemoving(true)} c={c} st={st} set={set} es={es} mine={mine} need={need} notify={notify} approveCL={approveCL} reject={reject} withdraw={withdraw} story={story} />}
        {removing && <RemoveHotelDialog c={c} st={st} set={set} onClose={() => setRemoving(false)} />}
        {rejecting && <RejectDialog c={c} onClose={() => setRejecting(false)} onConfirm={(r) => { update(st, set, c.id, { status: 'returned', returnReason: `Rejected by ${meName}: ${r}` }); setRejecting(false); notify(`Rejected. ${c.suggestedBy && c.suggestedBy !== 'System' ? c.suggestedBy : 'The creator'} has been notified and the change has returned to draft.`) }} />}

        </div>
      </Card>
    </div>
  )
}

function ActionArea({ c, st, set, es, mine, need, notify, approveCL, reject, withdraw, story, onRemove }: P & { onRemove: () => void; c: LogicChange; es: LStatus; mine: boolean; need: string; notify: (m: string) => void; approveCL: () => void; reject: () => void; withdraw: () => void; story: boolean }) {
  const cl = { name: clFor(c), first: clFor(c).split(' ')[0], role: 'Commercial lead' }
  const toLogic = () => set({ screen: 'logic', logicView: 'model' })

  if (mine) {
    const isPm = st.persona === 'pm'
    return (
      <div className="sticky top-0 z-20 rounded-t-xl border-b border-gray-200 bg-surface/95 px-6 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => (isPm ? set({ approveOpen: true, ...(story && c.id === WEMBLEY && st.jstep < 2 ? { jstep: 2 } : {}) }) : approveCL())} icon={<Check />}>Approve</Button>
          <Button variant="outline" onClick={reject} icon={<X />}>Reject</Button>
          <Button variant="outline" onClick={() => openImpacted(st, set, c)} icon={<SlidersHorizontal />}>Adjust</Button>
          {!c.removal && <Button variant="outline" onClick={onRemove} icon={<Ban />}>Withdraw hotel</Button>}
          <Button variant="ghost" onClick={toLogic}>Edit decision logic</Button>
        </div>
      </div>
    )
  }

  if (c.status === 'pending_cl' && st.persona === 'pm') {
    return (
      <div className="mt-5 grid grid-cols-1 gap-3 border-t border-gray-100 pt-5 md:grid-cols-2">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-emerald-800"><CircleCheck className="size-4" />Approved {c.pmAt} by {c.pmBy}</div>
          <div className="mt-2 flex items-center gap-2 text-[13px] text-gray-700"><Loader2 className="size-3.5 text-amber-600" />Pending approval by <b className="font-semibold">{cl.name}</b>, {cl.role}</div>
          <div className="mt-1 text-xs text-gray-500">{cl.first} has been notified by email and Teams.</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" icon={<Undo2 />} onClick={withdraw}>Cancel request</Button>
            <Button size="sm" variant={c.urgent ? 'primary' : 'outline'} icon={<BellRing />} onClick={() => { update(st, set, c.id, { urgent: !c.urgent }); if (!c.urgent) notify(`Push notification sent to ${cl.name}`) }}>{c.urgent ? 'Marked urgent' : 'Set as urgent'}</Button>
          </div>
          <div className="mt-2 text-[11px] text-gray-500">Setting as urgent sends a push notification to {cl.name}.</div>
        </div>
        <TrackControl c={c} st={st} set={set} notify={notify} />
      </div>
    )
  }

  if (c.status === 'pending' && st.persona === 'cl') {
    return <div className="mt-5 border-t border-gray-100 pt-5 text-[13px] text-gray-600">Waiting for the pricing manager to review. You will be notified if it needs your approval.</div>
  }

  if (c.status === 'processing' || c.status === 'live') {
    return (
      <div className="mt-5 grid grid-cols-1 gap-3 border-t border-gray-100 pt-5 md:grid-cols-2">
        <div className={cx('rounded-xl border p-4', c.status === 'live' ? 'border-emerald-200 bg-emerald-50/60' : 'border-brand-200 bg-brand-50/60')}>
          {c.status === 'live' ? (
            <div className="flex items-center gap-2 text-[15px] font-semibold text-emerald-800"><span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" /></span>Pricing change live</div>
          ) : (
            <div className="flex items-center gap-2 text-[15px] font-semibold text-brand-800"><Loader2 className="size-4 animate-spin" />Pricing change being processed</div>
          )}
          <div className="mt-2 space-y-0.5 text-[12.5px] text-gray-700">
            {c.pmBy && <div>Suggested by {c.pmBy} · {c.pmAt}</div>}
            {c.clBy && <div>Approved by {c.clBy} · {c.clAt}</div>}
            {c.status === 'live' ? <div className="font-medium text-emerald-800">Live since {c.liveAt}</div> : <div className="text-gray-500">Usually live within the hour.</div>}
          </div>
        </div>
        <TrackControl c={c} st={st} set={set} notify={notify} />
      </div>
    )
  }

  if (es === 'auto') {
    return (
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-5">
        <Button variant="outline" icon={<Undo2 />} onClick={() => { update(st, set, c.id, { status: 'rejected' }); notify('Auto-applied change reverted') }}>Revert</Button>
        <Button variant="ghost" onClick={toLogic}>Edit decision logic</Button>
      </div>
    )
  }
  return null
}

function ApproveDialog({ c, st, set }: P & { c: LogicChange }) {
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const t = st.thresholds
  const need = approvalNeed(c, t)
  const ok = reason && note.trim().length >= 5
  const close = () => set({ approveOpen: false })
  const confirm = () => {
    const me = who(st).name
    const p: Partial<LogicChange> = need === 'cl'
      ? { status: 'pending_cl', suggestedBy: me, pmBy: me, pmAt: stamp(st, '10:42'), pmReason: reason }
      : { status: 'processing', suggestedBy: me, pmBy: me, pmAt: stamp(st, '10:42'), pmReason: reason, clBy: me, clAt: stamp(st, '10:42') }
    update(st, set, c.id, p, { approveOpen: false })
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/25 p-5" onClick={close}>
      <div className="w-full max-w-lg rounded-xl border border-gray-200 bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="eyebrow">Approve pricing change</div>
            <h2 className="mt-1 text-lg font-semibold text-gray-900">{c.hotel}: {strategyLabel(c.from)} to {strategyLabel(c.to)}</h2>
            <p className="mt-1 text-[13px] text-gray-500">{c.delta > 0 ? '+' : '−'}{Math.abs(c.delta)}% · {c.dates}</p>
          </div>
          <button aria-label="Close" onClick={close} className="cursor-pointer rounded-lg border border-gray-200 p-2 hover:bg-gray-50"><X className="size-4" /></button>
        </div>
        <div className="mt-5 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-gray-700">Reason for change <span className="text-red-600">*</span></span>
            <select value={reason} onChange={(e) => setReason(e.target.value)} className={cx(inputCls, 'cursor-pointer')}>
              <option value="">Select a reason</option>
              {['Event demand', 'Competitor movement', 'Forecast change', 'Commercial requirement', 'Other'].map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-gray-700">Comment for approver <span className="text-red-600">*</span></span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Wembley added three concert nights; comp set already up 26%." className="min-h-20 resize-y rounded-lg border border-gray-200 p-3 text-sm shadow-xs placeholder:text-gray-400" />
          </label>
          {need === 'cl' && <div className="rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-900">This change is above the {t.cl}% commercial lead threshold, so it will go to {clFor(c)} for final approval.</div>}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button disabled={!ok} onClick={confirm} icon={<Check />}>{need === 'cl' ? `Approve and send to ${clFor(c).split(' ')[0]}` : 'Approve'}</Button>
        </div>
      </div>
    </div>
  )
}

/* -------------------- Proposal rationale & risk model ---------------------- */

interface ProposalBrief {
  conf: number
  confLabel: string
  confBasis: string
  reasons: [string, string][]
  central: { revpar: string; occ: string; profpar: string }
  stressed: { revpar: string; occ: string; profpar: string; note: string }
  inactionRisk: string
  approvalRisk: string
}

function buildProposalBrief(c: LogicChange, fromP: number, toP: number): ProposalBrief {
  if (c.id === WEMBLEY) {
    return {
      conf: 84,
      confLabel: 'High confidence',
      confBasis: 'Calibrated on 14 comparable stadium concert weekends at Wembley Park',
      reasons: [
        ['Achieve 96% target occupancy without early sell-out', 'On-the-books occupancy is already 86% (+4 pts ahead of the 82% target curve) with 4 days to go; holding volume-leaning sells out ~48h early.'],
        ['Align with competitor rate movement (£178 median)', `Local competitor set lifted rates +26% after the 3-night concert announcement, leaving our £${fromP} rate £${178 - fromP} below market.`],
        [`Push rate, from ${strategyLabel(c.from)} to ${strategyLabel(c.to)}`, 'Applies peak event BAR anchors and closes lower-yield discount buckets across Fri 18 – Sun 20 Dec.'],
      ],
      central: { revpar: '+£31 / night', occ: '96% (−1 pt)', profpar: '+£48k (3 nights)' },
      stressed: {
        revpar: '+£19 / night',
        occ: '90% (−7 pts)',
        profpar: '+£24k (3 nights)',
        note: 'Assumes steeper price elasticity (−6 pts occupancy vs central forecast). Break-even occupancy is 79%, so Extreme Rate still beats holding Volume-leaning by +£24k.',
      },
      inactionRisk: `Holding ${strategyLabel(c.from)} (£${fromP}) sells out ~48 hours before check-in at £41 below competitor median, turning away high-willingness-to-pay event guests and leaving ~£48k revenue uncaptured.`,
      approvalRisk: `Non-concert leisure demand on Sun 20 Dec shoulder night may show higher price resistance at £${toP}, risking 4–6 pts of occupancy, cushioned down to 79% break-even occupancy.`,
    }
  }

  const up = c.delta >= 0
  const conf = Math.max(66, Math.min(88, 82 - Math.floor(Math.abs(c.delta) / 3) + (hash(c.id) % 5)))
  const confLabel = conf >= 80 ? 'High confidence' : conf >= 70 ? 'Moderate confidence' : 'Guarded confidence'
  const occSig = c.signals.find(([k]) => k.toLowerCase().includes('occ'))?.[1] ?? (up ? '92% at current rate' : '64% at current rate')
  const compSig = c.signals.find(([k]) => k.toLowerCase().includes('comp'))?.[1] ?? (up ? 'competitor median moving higher' : 'competitor set discounting')
  const baseGbp = Math.max(2, Math.abs(c.gbp))
  const profNum = parseFloat(c.impact.profpar.replace(/[^0-9.]/g, '')) || 12
  const stressRev = up ? `+£${Math.max(1, Math.round(baseGbp * 0.45))} / night` : `+£${Math.max(1, Math.round(baseGbp * 0.2))} / night`
  const stressProf = `+£${Math.max(2, Math.round(profNum * 0.48))}k`

  return {
    conf,
    confLabel,
    confBasis: `Based on historical price-response (${models.elasticity}) across comparable ${c.region} dates`,
    reasons: up
      ? [
          ['Pace occupancy to target without selling out early', `Forecast occupancy is ${occSig}, running ahead of the target curve for ${c.dates}.`],
          ['Match market & competitor rate position', `Market signal shows ${compSig.toLowerCase()}, supporting a move from £${fromP} to £${toP}.`],
          [`Push rate, from ${strategyLabel(c.from)} to ${strategyLabel(c.to)}`, `Lifts volume, rate and cap anchors to capture stronger willingness to pay.`],
        ]
      : [
          ['Recover occupancy back toward target curve', `Forecast occupancy is ${occSig}, trailing the pace needed to hit plan over ${c.dates}.`],
          ['Restore competitive rate positioning', `Market signal shows ${compSig.toLowerCase()}, requiring a sharper £${toP} rate vs £${fromP} today.`],
          [`Push volume, from ${strategyLabel(c.from)} to ${strategyLabel(c.to)}`, `Lowers pricing anchors to stimulate conversion and protect room volume.`],
        ],
    central: { revpar: c.impact.revpar.replace(' per room night', ' / night'), occ: c.impact.occ, profpar: c.impact.profpar },
    stressed: {
      revpar: stressRev,
      occ: up ? '−5 pts vs no-change' : '+3 pts vs no-change',
      profpar: stressProf,
      note: up
        ? `Models 1σ steeper price resistance (−4 pts occupancy vs central). Strategy move remains net-positive (${stressProf} revenue) above break-even.`
        : `Models weaker demand elasticity (+3 pts pickup instead of ${c.impact.occ}). Rate dilution trims upside to ${stressProf}, near RevPAR break-even.`,
    },
    inactionRisk: up
      ? `Staying on ${strategyLabel(c.from)} (£${fromP}) risks early sell-out on peak nights and forfeits an estimated ${c.impact.profpar} in revenue.`
      : `Staying on ${strategyLabel(c.from)} (£${fromP}) leaves the hotel overpriced vs market, risking spoiled inventory and widening the occupancy shortfall.`,
    approvalRisk: up
      ? `Moving to ${strategyLabel(c.to)} (£${toP}) could slow conversion on shoulder nights if late demand softens, trading 3–5 pts of occupancy for rate.`
      : `Lowering anchors to ${strategyLabel(c.to)} (£${toP}) dilutes ARR on guests who would have booked anyway if late pickup is stronger than forecast.`,
  }
}

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function stayNights(label: string) {
  const n = nightsIn(label) ?? 1
  const match = label.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)?\s*(\d{1,2})(?:\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?/)
  const mon = match?.[2] ?? label.match(/Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/)?.[0]
  if (!match || !mon || MONS.indexOf(mon) < 0) return [label]
  return Array.from({ length: n }, (_, i) => {
    const dt = new Date(Date.UTC(2026, MONS.indexOf(mon), Number(match[1]) + i))
    return `${WEEK[dt.getUTCDay()]} ${dt.getUTCDate()} ${MONS[dt.getUTCMonth()]}`
  })
}

function nightPlan(c: LogicChange) {
  const nights = stayNights(c.dates)
  const move = dialMove(c)
  return nights.map((label, i) => {
    const last = i === nights.length - 1 && nights.length > 1 && move.steps > 1
    const steps = move.dir === 'up' || move.dir === 'down' ? (last ? 1 : move.steps) : 0
    return { label, steps, dir: move.dir }
  })
}

function nearbyCluster(c: LogicChange) {
  const move = dialMove(c)
  const full = move.dir === 'down' ? -move.steps : move.steps
  if (c.id === WEMBLEY) {
    return [
      { name: 'London Wembley Park', km: 0, steps: 3 },
      { name: 'London Wembley Stadium', km: 0.5, steps: 3 },
      { name: 'London Neasden', km: 2.1, steps: 2 },
      { name: 'London Willesden', km: 3.1, steps: 1 },
      { name: 'London Brent Cross', km: 3.8, steps: 1 },
      { name: 'London Harrow', km: 4.2, steps: 1 },
      { name: 'London Kilburn', km: 4.9, steps: 1 },
    ]
  }
  const peers = estateHotels.filter((h) => h.region === c.region && h.name !== c.hotel).slice(0, 6)
  const km = [0.8, 1.6, 2.4, 3.5, 6.2, 8.4]
  return [{ name: c.hotel, km: 0, steps: full }, ...peers.map((h, i) => ({ name: h.name, km: km[i], steps: Math.max(1, Math.abs(full) - Math.floor((i + 1) / 2)) * Math.sign(full || 1) }))]
}

function Flagged({ c, visitMult, occTo, ahead, up, occFrom, compPct, median, gapMkt }: { c: LogicChange; visitMult: string; occTo: number; ahead: number; up: boolean; occFrom: number; compPct: number; median: number; gapMkt: number }) {
  const pace = c.signals.find(([k]) => /pace/i.test(k))?.[1]?.match(/[+-]?\d+%/)?.[0] ?? (up ? '+12%' : '−8%')
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Tile label="Demand" value={visitMult} sub="Hotel site visits against the alert threshold" />
      <Tile label="Occupancy on the books" value={`${occTo}%`} sub={`${ahead} pts ${up ? 'ahead of' : 'behind'} the ${occFrom}% forecast`} />
      <Tile label="Pace, last 7 days" value={pace} sub={`Competitor median ${up ? 'up' : 'down'} ${compPct}% to £${median}. Gap ${gapMkt < 0 ? '−' : '+'}£${Math.abs(gapMkt)}.`} />
    </div>
  )
}

function Recommend({ c, brief, fromP, toP, includeNearby, onInclude, onNearby }: { c: LogicChange; brief: ProposalBrief; fromP: number; toP: number; includeNearby: boolean; onInclude: () => void; onNearby: () => void }) {
  const move = dialMove(c)
  const nights = nightPlan(c)
  const cluster = nearbyCluster(c).filter((h) => h.km <= 5)
  const headline = c.id === WEMBLEY
    ? 'Dial up rate, most on Friday and Saturday'
    : move.dir === 'down' ? `Dial down rate across ${c.dates}` : move.dir === 'hold' ? 'Hold the current rate' : `Dial up rate across ${c.dates}`
  const body = c.id === WEMBLEY
    ? 'Sunday rises less, to protect demand from guests who are not going to the concert.'
    : move.dir === 'down'
      ? `Lowers the rate from £${fromP} to £${toP} so bookings can catch up on the nights that are trailing.`
      : `Raises the rate from £${fromP} to £${toP} on the nights where demand is ahead of the current price.`
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
      <div className="text-[13px] font-semibold text-emerald-800">{brief.conf}% model confidence</div>
      <h3 className="mt-2 text-[18px] font-semibold tracking-tight text-gray-900">{headline}</h3>
      <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-gray-700">{body}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-surface px-3 py-2.5">
        <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-gray-800">
          <Toggle on={includeNearby} onClick={onInclude} label="Include nearby hotels" />
          Include nearby hotels
        </label>
        <button type="button" onClick={onNearby} className="cursor-pointer text-[13px] font-medium text-brand-700 hover:underline">{includeNearby ? `${cluster.length} hotels within 5 km` : c.hotel} · Review hotels</button>
      </div>
      <div className="mt-4">
        <RateRangeChart c={c} fromP={fromP} toP={toP} nights={nights} />
      </div>
    </div>
  )
}

type NightMove = { label: string; steps: number; dir: 'up' | 'down' | 'hold' | 'off' }
type RateBand = { low: number; high: number; mid: number }

function rateBand(mid: number): RateBand {
  return { low: Math.round(mid * 0.62), high: Math.round(mid * 1.44), mid }
}

function nightRates(c: LogicChange, fromP: number, toP: number, nights: NightMove[]) {
  const move = dialMove(c)
  const perStep = move.steps > 0 ? (toP - fromP) / move.steps : 0
  const wobble = [0.96, 1, 0.9]
  return nights.map((night, i) => {
    const todayMid = Math.max(40, Math.round(fromP * wobble[i % wobble.length]))
    const shift = night.dir === 'up' || night.dir === 'down' ? Math.round(perStep * night.steps) : 0
    return { ...night, today: rateBand(todayMid), proposed: rateBand(todayMid + shift) }
  })
}

function dialPhrase(dir: NightMove['dir'], steps: number) {
  if (dir === 'off') return 'Off sale'
  if (dir === 'hold' || steps === 0) return 'Hold'
  return `Dial ${dir} by ${steps} ${steps === 1 ? 'step' : 'steps'}`
}

function axisTicks(min: number, max: number) {
  const rough = (max - min) / 4
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(rough, 1))))
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? rough
  const start = Math.ceil(min / step) * step
  const ticks: number[] = []
  for (let v = start; v < max - step * 0.2; v += step) ticks.push(Math.round(v))
  return ticks
}

function RateRangeChart({ c, fromP, toP, nights }: { c: LogicChange; fromP: number; toP: number; nights: NightMove[] }) {
  const rows = nightRates(c, fromP, toP, nights)
  const values = rows.flatMap((row) => [row.today.low, row.today.high, row.proposed.low, row.proposed.high])
  const min = Math.max(0, Math.floor((Math.min(...values) - 12) / 20) * 20)
  const max = Math.ceil((Math.max(...values) + 12) / 20) * 20
  const span = Math.max(1, max - min)
  const x = (v: number) => ((v - min) / span) * 100
  const ticks = axisTicks(min, max)
  return (
    <div>
      <div className="text-[15px] font-semibold text-gray-900">Rate range, today → recommendation</div>
      <p className="mt-1 text-xs text-gray-500">Lowest to highest flex rate on sale for each night. The tick marks the mid rate. Each numbered mark is one dial step from today's mid to the recommendation.</p>
      <div className="mt-4 flex flex-col gap-6">
        {rows.map((row) => {
          const same = row.today.mid === row.proposed.mid
          const moving = (row.dir === 'up' || row.dir === 'down') && row.steps > 0 && !same
          return (
            <div key={row.label} className="grid grid-cols-[6.25rem_minmax(0,1fr)_auto] items-center gap-x-4">
              <span className="text-[13px] text-gray-700">{row.label}</span>
              <div className="flex min-w-[10rem] flex-col justify-center gap-1.5">
                <RangeBar band={row.today} x={x} tone="bg-gray-400" />
                {moving && <StepRail from={row.today.mid} to={row.proposed.mid} steps={row.steps} x={x} />}
                <RangeBar band={row.proposed} x={x} tone="bg-[#6f9f3a]" />
              </div>
              <div className="flex flex-col items-end gap-2 text-right text-[12px] leading-5 whitespace-nowrap">
                <div className="font-medium text-gray-800">{dialPhrase(row.dir, row.steps)}</div>
                <div className="tabular">
                  <span className="text-gray-500">£{row.today.low}–£{row.today.high}</span>
                  <span className="text-gray-400"> → </span>
                  <span className="font-semibold text-gray-900">£{row.proposed.low}–£{row.proposed.high}</span>
                </div>
                <div className="text-gray-500 tabular">{same ? `Mid £${row.today.mid}, unchanged` : `Mid £${row.today.mid} → £${row.proposed.mid}`}</div>
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-1 grid grid-cols-[6.25rem_minmax(0,1fr)_auto] gap-x-4">
        <span />
        <div className="relative h-5 min-w-[10rem] border-t border-gray-200 text-[11px] text-gray-500">
          <span className="absolute top-1 left-0">£{min}</span>
          {ticks.filter((tick) => tick - min > span * 0.12 && max - tick > span * 0.12).map((tick) => (
            <span key={tick} className="absolute top-1 -translate-x-1/2" style={{ left: `${x(tick)}%` }}>£{tick}</span>
          ))}
          <span className="absolute top-1 right-0">£{max}</span>
        </div>
        <span />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-500">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-gray-400" />Today</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-[#6f9f3a]" />Recommendation</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-px bg-gray-800" />Mid rate</span>
        <span className="inline-flex items-center gap-1.5"><span className="flex size-4 items-center justify-center rounded-full bg-[#6f9f3a] text-[9px] font-semibold text-white">1</span>Dial step</span>
      </div>
    </div>
  )
}

/** Numbered marks along the mid-rate move, one per dial step. The last mark sits on the recommended mid. */
function StepRail({ from, to, steps, x }: { from: number; to: number; steps: number; x: (v: number) => number }) {
  const marks = Array.from({ length: steps }, (_, i) => ({ n: i + 1, v: from + ((to - from) * (i + 1)) / steps }))
  const left = Math.min(x(from), x(to))
  const width = Math.abs(x(to) - x(from))
  return (
    <div className="relative h-5" aria-hidden>
      <div className="absolute top-1/2 h-px bg-gray-300" style={{ left: `${left}%`, width: `${width}%` }} />
      <span className="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gray-400" style={{ left: `${x(from)}%` }} />
      {marks.map((m) => (
        <span key={m.n} className="absolute top-1/2 flex size-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#6f9f3a] text-[9px] font-semibold leading-none text-white" style={{ left: `${x(m.v)}%` }}>{m.n}</span>
      ))}
    </div>
  )
}

function RangeBar({ band, x, tone }: { band: RateBand; x: (v: number) => number; tone: string }) {
  const left = x(band.low)
  const width = Math.max(1.5, x(band.high) - left)
  return (
    <div className="relative h-3">
      <div className={cx('absolute top-1/2 h-2 -translate-y-1/2 rounded-full', tone)} style={{ left: `${left}%`, width: `${width}%` }} />
      <span className="absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-gray-900" style={{ left: `${x(band.mid)}%` }} />
    </div>
  )
}

/** Occupancy to arrival, in the same frame as the Workspace curves. */
function ExpectCurve({ up, fromP, toP }: { up: boolean; fromP: number; toP: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const labels = ['24w', '20w', 'Today', '16w', '12w', '8w', '4w', 'Arrival']
  const today = 2
  const forecast = [5, 11, 18, 28, 40, 55, 72, 90]
  const books = [4, 16, 48]
  const fast = [48, 66, 84, 98, 100, 100]
  const slow = [48, 56, 66, 78, 90, 100]
  const held = up ? fast : slow
  const approved = up ? slow : fast
  const minY = -6
  const maxY = 108
  const xPct = (i: number) => (i / (labels.length - 1)) * 100
  const yPct = (v: number) => 92 - ((v - minY) / (maxY - minY)) * 84
  const line = (arr: number[], start: number) => arr.map((v, i) => `${xPct(i + start)},${yPct(v)}`).join(' ')
  const yTicks = [100, 75, 50, 25, 0]
  const at = (arr: number[] | null, i: number, start = 0) => {
    if (!arr) return null
    const idx = i - start
    return idx >= 0 && idx < arr.length ? arr[idx] : null
  }
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[15px] font-semibold leading-5 text-gray-900">Occupancy to arrival</div>
          <div className="mt-1.5 text-xs text-gray-500">On the books against the forecast. From today, approved against held.</div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-600">
          <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-gray-400" />Forecast</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-brand-300" />If held</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-brand-600" />On the books, then approved</span>
        </div>
      </div>
      <div className="mt-5 rounded-xl border border-gray-200 bg-surface p-4">
        <div className="flex gap-2">
          <div className="flex h-56 w-8 flex-none flex-col justify-between py-1 text-right text-[11px] text-gray-400 tabular">
            {yTicks.map((v) => <span key={v}>{v}%</span>)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative h-56" onMouseLeave={() => setHover(null)}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible" role="img" aria-label="Forecast occupancy, on the books to today, then if the rate is approved or held">
                {yTicks.map((v) => (
                  <line key={v} x1={0} x2={100} y1={yPct(v)} y2={yPct(v)} className="stroke-gray-100" vectorEffect="non-scaling-stroke" />
                ))}
                <line x1={xPct(today)} x2={xPct(today)} y1={4} y2={95} className="stroke-brand-200" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
                <polygon points={`0,95 ${line(books, 0)} ${xPct(today)},95`} className="fill-brand-500/10" />
                <polyline points={line(forecast, 0)} fill="none" className="stroke-gray-400" strokeWidth={1.75} strokeDasharray="5 4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                <polyline points={line(held, today)} fill="none" className="stroke-brand-300" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                <polyline points={line(books, 0)} fill="none" className="stroke-brand-600" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                <polyline points={line(approved, today)} fill="none" className="stroke-brand-600" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                {hover !== null && <line x1={xPct(hover)} x2={xPct(hover)} y1={4} y2={95} className="stroke-gray-300" vectorEffect="non-scaling-stroke" />}
                {labels.map((label, i) => (
                  <rect key={label} x={xPct(i) - 6} y={0} width={12} height={100} fill="transparent" onMouseEnter={() => setHover(i)} />
                ))}
              </svg>
              <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${xPct(today)}%`, top: `${yPct(books[today])}%` }}>
                <span className="block size-3.5 rounded-full border-2 border-surface bg-brand-600 shadow-sm ring-4 ring-brand-500/20" />
              </span>
              <span className="pointer-events-none absolute top-0.5 -translate-x-1/2 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-brand-700" style={{ left: `${xPct(today)}%` }}>
                Today · £{fromP} → £{toP}
              </span>
              {hover !== null && (
                <div className="pointer-events-none absolute top-7 z-20 -translate-x-1/2 rounded-lg border border-gray-200 bg-surface px-2.5 py-1.5 text-[11px] whitespace-nowrap shadow-md" style={{ left: `${Math.min(78, Math.max(22, xPct(hover)))}%` }}>
                  <div className="font-semibold text-gray-900">{labels[hover] === 'Today' ? 'Today' : labels[hover] === 'Arrival' ? 'Arrival' : `${labels[hover]} to arrival`}</div>
                  <div className="text-gray-600 tabular">
                    Forecast {forecast[hover]}%
                    {at(books, hover) != null ? ` · On the books ${at(books, hover)}%` : ''}
                    {at(held, hover, today) != null ? ` · Held ${at(held, hover, today)}%` : ''}
                    {at(approved, hover, today) != null ? ` · Approved ${at(approved, hover, today)}%` : ''}
                  </div>
                </div>
              )}
            </div>
            <div className="relative mt-2 h-4">
              {labels.map((label, i) => (
                <span
                  key={label}
                  className={cx(
                    'absolute top-0 text-[10.5px] whitespace-nowrap',
                    i === 0 ? 'left-0' : i === labels.length - 1 ? 'right-0' : '-translate-x-1/2',
                    i === today ? 'font-semibold text-brand-700' : 'text-gray-500',
                  )}
                  style={i === 0 || i === labels.length - 1 ? undefined : { left: `${xPct(i)}%` }}
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Expect({ c, shown, fromP, toP, revenueV, occV, occS }: { c: LogicChange; brief: ProposalBrief; shown: ProposalBrief['central']; fromP: number; toP: number; revenueV: string; occV: string; occS?: string }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <ExpectCurve up={c.delta >= 0} fromP={fromP} toP={toP} />
      <div>
        <div className="text-[28px] leading-none font-semibold tracking-tight text-positive tabular">{revenueV}</div>
        <p className="mt-1 text-[13px] text-gray-600">Extra revenue vs holding. RevPAR {shown.revpar}.</p>
        <div className="mt-4 overflow-hidden rounded-lg border border-gray-200">
          <div className="grid grid-cols-4 bg-gray-50 px-3 py-2 text-[11px] font-medium text-gray-500"><span /><span>Hold</span><span>Approve</span><span>Effect</span></div>
          <div className="grid grid-cols-4 border-t border-gray-100 px-3 py-2 text-[13px]"><span className="text-gray-600">Average rate</span><span className="tabular">£{fromP}</span><span className="tabular">£{toP}</span><span className="tabular">{toP - fromP >= 0 ? '+' : '−'}£{Math.abs(toP - fromP)}</span></div>
          <div className="grid grid-cols-4 border-t border-gray-100 px-3 py-2 text-[13px]"><span className="text-gray-600">Occupancy</span><span className="tabular">{occS ? '—' : occV}</span><span className="tabular">{occV}</span><span className="tabular">{occS ?? 'vs hold'}</span></div>
        </div>
      </div>
    </div>
  )
}

function NearbyPane({ c, onClose }: { c: LogicChange; onClose: () => void }) {
  const cluster = nearbyCluster(c)
  const [radius, setRadius] = useState(5)
  const [steps, setSteps] = useState<Record<string, number>>(() => Object.fromEntries(cluster.map((h) => [h.name, h.steps])))
  const [picked, setPicked] = useState<Set<string>>(() => new Set(cluster.filter((h) => h.km <= 2.5).map((h) => h.name)))
  const shown = cluster.filter((h) => h.km <= radius)
  const pounds = (h: { name: string; km: number }) => Math.round((steps[h.name] ?? 0) * 16 * Math.max(0.25, 1 - h.km / 10))
  const total = shown.filter((h) => picked.has(h.name)).reduce((sum, h) => sum + pounds(h), 0)
  const toggle = (name: string) => setPicked((cur) => { const next = new Set(cur); next.has(name) ? next.delete(name) : next.add(name); return next })
  return (
    <div className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-gray-200 bg-surface shadow-2xl">
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
        <h2 className="text-[16px] font-semibold text-gray-900">Nearby hotels</h2>
        <button type="button" aria-label="Close nearby hotels" onClick={onClose} className="cursor-pointer rounded-lg border border-gray-200 p-1.5 hover:bg-gray-50"><X className="size-4" /></button>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-3">
        <span className="text-xs text-gray-500">Radius</span>
        {[1, 3, 5, 10].map((km) => <button key={km} type="button" onClick={() => setRadius(km)} className={cx('cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium', radius === km ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700')}>{km} km</button>)}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="relative mx-auto mb-4 aspect-square max-h-52 rounded-xl bg-gray-50">
          {[28, 46, 64].map((r) => <span key={r} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-gray-300" style={{ width: `${r * 2}%`, height: `${r * 2}%` }} />)}
          <span className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gray-900" title={c.hotel} />
          {shown.filter((h) => h.km > 0).map((h, i) => {
            const angle = (-70 + i * 48) * Math.PI / 180
            const dist = Math.min(42, (h.km / radius) * 42)
            return <span key={h.name} title={`${h.name}, ${h.km} km`} className={cx('absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full', picked.has(h.name) ? 'bg-emerald-600' : 'bg-gray-300')} style={{ left: `${50 + Math.cos(angle) * dist}%`, top: `${50 + Math.sin(angle) * dist}%` }} />
          })}
        </div>
        <div className="flex flex-col divide-y divide-gray-100">
            {shown.map((h) => (
              <div key={h.name} className="flex items-center gap-3 py-2.5">
                <input type="checkbox" aria-label={`Include ${h.name}`} checked={picked.has(h.name)} onChange={() => toggle(h.name)} className="size-4 cursor-pointer accent-emerald-600" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium text-gray-900">{h.name}</div>
                  <div className="text-[11px] text-gray-500">{h.km === 0 ? 'Event hotel' : `${h.km} km`}{h.km > 2.5 ? ' · Optional' : ' · Suggested'}</div>
                  <input aria-label={`Steps for ${h.name}`} type="range" min={-3} max={3} step={1} value={steps[h.name] ?? 0} onChange={(e) => setSteps((cur) => ({ ...cur, [h.name]: Number(e.target.value) }))} className="mt-1 w-full cursor-pointer accent-emerald-600" />
                </div>
                <div className="w-16 text-right text-[13px] font-medium text-gray-900 tabular">{(steps[h.name] ?? 0) >= 0 ? '+' : '−'}£{Math.abs(pounds(h))}k</div>
              </div>
            ))}
            {shown.length === 0 && <p className="py-6 text-center text-sm text-gray-500">No hotels inside {radius} km.</p>}
          </div>
      </div>
      <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3">
        <div className="text-[13px] text-gray-700"><b className="font-semibold tabular">{shown.filter((h) => picked.has(h.name)).length} of {cluster.length} hotels</b> · <span className={total >= 0 ? 'text-positive' : 'text-amber-800'}>{total >= 0 ? '+' : '−'}£{Math.abs(total)}k</span></div>
        <Button onClick={onClose}>Done</Button>
      </div>
    </div>
  )
}

function ApprovalBanner({ c, es, t, need, o, cl }: { c: LogicChange; es: LStatus; t: Thresholds; need: 'none' | 'pm' | 'cl'; o: { stage: string; th: number; over: number }; cl: string }) {
  if (es === 'auto') {
    return (
      <div className="flex gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-[13px] leading-relaxed text-gray-700">
        <CircleCheck className="mt-0.5 size-4 flex-none text-emerald-600" />
        <span>Applied automatically by your decision logic: <b className="font-semibold">{c.rule || 'within thresholds'}</b>. A {Math.abs(c.delta)}% move is within your {t.pm}% approval threshold, so no decision was needed.</span>
      </div>
    )
  }
  const done = ['processing', 'live'].includes(c.status)
  if (c.removal) {
    return (
      <div className={cx('flex gap-3 rounded-xl border px-4 py-3 text-[13px] leading-relaxed', done ? 'border-emerald-200 bg-emerald-50/60 text-gray-800' : 'border-amber-200 bg-amber-50 text-amber-950')}>
        {done ? <CircleCheck className="mt-0.5 size-4 flex-none text-emerald-600" /> : <TriangleAlert className="mt-0.5 size-4 flex-none text-amber-600" />}
        <div>
          {done
            ? <><b className="font-semibold">Hotel removal approved:</b> {c.hotel} is being withdrawn from sale.{c.clBy ? <> Approved by {c.clBy} at {c.clAt}.</> : null}</>
            : <><b className="font-semibold">Approval required:</b> taking a hotel off sale always needs {c.status === 'pending' ? 'a pricing manager' : `${cl}, the commercial lead,`} to approve it, whatever its size.{c.pmBy && <> Requested by {c.pmBy} at {c.pmAt}{c.pmReason && <>, reason: {c.pmReason}</>}.</>}</>}
        </div>
      </div>
    )
  }
  return (
    <div className={cx('flex gap-3 rounded-xl border px-4 py-3 text-[13px] leading-relaxed', done ? 'border-emerald-200 bg-emerald-50/60 text-gray-800' : 'border-amber-200 bg-amber-50 text-amber-950')}>
      {done ? <CircleCheck className="mt-0.5 size-4 flex-none text-emerald-600" /> : <TriangleAlert className="mt-0.5 size-4 flex-none text-amber-600" />}
      <div>
        {c.status === 'pending' ? (
          <>
            <b className="font-semibold">Approval required:</b> {c.delta > 0 ? '+' : '−'}{Math.abs(c.delta)}% exceeds your {t.pm}% limit
            {need === 'cl' ? <> and the commercial lead&apos;s {t.cl}% limit. {cl} approves next.</> : '.'}
          </>
        ) : c.status === 'pending_cl' ? (
          <>
            <b className="font-semibold">Commercial lead approval required:</b> {c.delta > 0 ? '+' : '−'}{Math.abs(c.delta)}% exceeds the {o.th}% {o.stage === 'cl' ? 'commercial lead' : 'approval'} limit by +{o.over} pts
            {o.stage === 'pm' && <>, and a pricing manager submitted it so a second person approves</>}.{' '}
            {c.pmBy && <>{c.revisedBy ? `Revised as version ${c.version} by ${c.revisedBy}` : `Suggested by ${c.pmBy} at ${c.pmAt}`}{c.pmReason && <>, reason: {c.pmReason}</>}.</>}
          </>
        ) : (
          <>
            <b className="font-semibold">{c.status === 'returned' || c.status === 'rejected' ? 'Proposal returned:' : 'Proposal approved:'}</b> {c.delta > 0 ? '+' : '−'}{Math.abs(c.delta)}% strategy move ({o.over} pts above the {o.th}% limit).{' '}
            {c.clBy ? <>Approved by {c.clBy} at {c.clAt}.</> : c.returnReason ? <>{c.returnReason}.</> : null}
          </>
        )}
      </div>
    </div>
  )
}

function RemovalSummary({ c }: { c: LogicChange }) {
  const sites = c.signals.find(([k]) => k === 'Channels')?.[1] ?? 'All channels'
  const rows: [string, string][] = c.signals.filter(([k]) => k !== 'Channels')
  return (
    <section className="flex flex-col gap-4">
      <h3 className="eyebrow border-b border-gray-200 pb-2 leading-7">What happens if approved</h3>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Tile label="Hotel" value={c.hotel} sub={c.region} />
        <Tile label="Withdrawn from" value={sites === 'All channels' ? 'All channels' : `${sites.split(', ').length} channels`} sub={sites === 'All channels' ? 'Every site and sales channel' : sites} />
        {rows.map(([k, v]) => <Tile key={k} label={k} value={v} />)}
      </div>
      <p className="text-[13px] leading-relaxed text-gray-600">No new bookings will be taken on these channels for the dates above. Existing bookings are not cancelled.</p>
    </section>
  )
}

function RemoveHotelDialog({ c, st, set, onClose }: P & { c: LogicChange; onClose: () => void }) {
  const [sites, setSites] = useState<Set<string>>(new Set<string>(channels))
  const [from, setFrom] = useState('2026-12-14')
  const [until, setUntil] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const all = sites.size === channels.length
  const ok = sites.size > 0 && !!reason && note.trim().length >= 5 && (!until || until >= from)
  const fmt = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const toggleSite = (s: string) => { const n = new Set(sites); n.has(s) ? n.delete(s) : n.add(s); setSites(n) }
  const confirm = () => {
    const me = who(st)
    const at = stamp(st, '10:44')
    const chan = all ? 'All channels' : [...sites].join(', ')
    const base: LogicChange = {
      id: `rm-${c.hotel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
      hotel: c.hotel, region: c.region, portfolio: c.portfolio,
      event: `Withdraw hotel from sale: ${all ? 'all channels' : `${sites.size} of ${channels.length} channels`}`,
      dates: until ? `${fmt(from)} – ${fmt(until)}` : `From ${fmt(from)}, until further notice`,
      from: c.from, to: c.from, delta: 0, gbp: 0, hrs: 0, status: 'pending_cl', removal: true,
      requested: at, suggestedBy: me.name, pmBy: me.name, pmAt: at, pmReason: reason, version: 1,
      signals: [['Channels', chan], ['Effective', until ? `${fmt(from)} to ${fmt(until)}` : `${fmt(from)}, until further notice`], ['Reason', reason], ['Comment', note.trim()]],
      impact: { revpar: 'n/a', occ: 'n/a', profpar: 'n/a' },
    }
    // Taking a hotel off sale always needs sign-off; a commercial lead can approve their own request.
    const change: LogicChange = st.persona === 'cl' ? { ...base, status: 'processing', clBy: me.name, clAt: at } : base
    set({ lchanges: [change, ...st.lchanges], selL: change.id, lfilter: 'all' })
    onClose()
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/25 p-5" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="remove-title" className="max-h-full w-full max-w-lg overflow-y-auto rounded-xl border border-gray-200 bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="eyebrow">Withdraw hotel from sale</div>
            <h2 id="remove-title" className="mt-1 text-lg font-semibold text-gray-900">{c.hotel}</h2>
            <p className="mt-1 text-[13px] text-gray-500">Withdraws the hotel from the sales channels you choose. It is raised as a change and approved like any other.</p>
          </div>
          <button aria-label="Close" onClick={onClose} className="cursor-pointer rounded-lg border border-gray-200 p-2 hover:bg-gray-50"><X className="size-4" /></button>
        </div>
        <div className="mt-5 flex flex-col gap-4">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[13px] font-medium text-gray-700">Withdraw from <span className="text-red-600">*</span></span>
              <button type="button" onClick={() => setSites(all ? new Set() : new Set<string>(channels))} className="cursor-pointer text-xs font-medium text-brand-700 hover:underline">{all ? 'Clear all' : 'Select all'}</button>
            </div>
            <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
              {channels.map((s) => (
                <label key={s} className="flex cursor-pointer items-center gap-2 py-1 text-[13px] text-gray-700">
                  <input type="checkbox" checked={sites.has(s)} onChange={() => toggleSite(s)} className="size-4 cursor-pointer rounded border-gray-300 accent-[var(--color-brand-600)]" />{s}
                </label>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium text-gray-700">From</span>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium text-gray-700">Until <span className="font-normal text-gray-500">(optional)</span></span>
              <input type="date" value={until} min={from} onChange={(e) => setUntil(e.target.value)} className={inputCls} />
            </label>
          </div>
          <p className="-mt-2 text-xs text-gray-500">{until ? `Off sale ${fmt(from)} to ${fmt(until)}.` : 'Leave “Until” empty to keep the hotel off sale until further notice.'}</p>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-gray-700">Reason <span className="text-red-600">*</span></span>
            <select value={reason} onChange={(e) => setReason(e.target.value)} className={cx(inputCls, 'cursor-pointer')}>
              <option value="">Select a reason</option>
              {['Refurbishment or maintenance', 'Safety or operational issue', 'Closing for the season', 'Block booked offline', 'Other'].map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-gray-700">Comment for approver <span className="text-red-600">*</span></span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Fire alarm works across floors 2 to 4; rooms unavailable until 20 Dec." className="min-h-20 resize-y rounded-lg border border-gray-200 p-3 text-sm shadow-xs placeholder:text-gray-400" />
          </label>
          <div className="rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-900">{st.persona === 'cl' ? 'As commercial lead you can approve this yourself, so it will be processed straight away.' : `Taking a hotel off sale always needs approval, so this goes to ${clFor(c)}.`} Existing bookings are not cancelled.</div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!ok} onClick={confirm} icon={<Ban />}>{st.persona === 'cl' ? 'Withdraw hotel' : 'Submit for approval'}</Button>
        </div>
      </div>
    </div>
  )
}

function RejectDialog({ c, onClose, onConfirm }: { c: LogicChange; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState('')
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/25 p-5" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="eyebrow">Reject pricing change</div>
        <h2 className="mt-1 text-lg font-semibold text-gray-900">{eventTitle(c)}</h2>
        <label className="mt-5 flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-gray-700">Reason <span className="text-red-600">*</span></span>
          <select value={reason} onChange={(e) => setReason(e.target.value)} className={cx(inputCls, 'cursor-pointer')}>
            <option value="">Select a reason</option>
            {['Signal not reliable', 'Conflicts with a commercial agreement', 'Too large a move for these dates', 'Better option available', 'Other'].map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <p className="mt-3 text-xs text-gray-500">The creator is notified and the change returns to draft.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!reason} onClick={() => onConfirm(reason)}>Reject</Button>
        </div>
      </div>
    </div>
  )
}
