import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpDown, BellRing, Check, ChevronDown, ChevronRight, Minus, Search, TriangleAlert, X } from 'lucide-react'
import type { AppState, SetState } from '../data'
import { ABERDEEN, hash, approvalNeed, estateHotels, impactedHotels, inPortfolio, intentShort, isMine, openHours, portfolioOf, recentMoves, sortChanges, WEMBLEY, type LogicChange } from '../flow'
import { Badge, Card, cx } from '../components/ui'
import { useMenu } from '../components/useMenu'
import { StackedBar } from '../components/charts'
import { fmtPct, fmtPts, flexStateOf, occStateOf, offModelOf, paceStateOf, segmentRows, type Segment, type SegmentRow } from '../insights'
import { SITE_NIGHT_WINDOW, segmentDummy, type DummyGroup, type DummyGroupId } from '../segmentDummy'
import { ragDot, strategyReviewFor, verdictFor, verdictTone } from './Review'

type P = { st: AppState; set: SetState }

export default function Home({ st, set }: P) {
  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-6 md:px-8">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-gray-900">Overview</h1>
      <Overview st={st} set={set} />
      <PerformanceSection st={st} set={set} />
    </div>
  )
}

/** A page section. With reveal it starts closed and the heading opens it. */
function Section({ title, controls, onDeep, deepLabel, children, reveal }: { title: string; controls?: ReactNode; onDeep: () => void; deepLabel: string; children: ReactNode; reveal?: boolean }) {
  const [open, setOpen] = useState(!reveal)
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {reveal ? (
          <h2 className="text-[19px] font-semibold tracking-tight text-gray-900">
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex cursor-pointer items-center gap-1.5 hover:text-brand-700"><ChevronRight className={cx('size-5 transition-transform', open && 'rotate-90')} />{title}</button>
          </h2>
        ) : <h2 className="text-[19px] font-semibold tracking-tight text-gray-900">{title}</h2>}
        {open && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {controls}
            <button onClick={onDeep} className="flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-brand-700 hover:bg-brand-50">
              {deepLabel} <ArrowRight className="size-4" />
            </button>
          </div>
        )}
      </div>
      {open && children}
    </section>
  )
}

function Seg<T extends string | number>({ items, value, onChange }: { items: [T, ReactNode][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex h-8 items-center rounded-lg border border-gray-200 bg-surface p-0.5">
      {items.map(([k, l]) => (
        <button key={String(k)} onClick={() => onChange(k)} className={cx('flex h-full cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors [&_svg]:size-4', value === k ? 'bg-brand-50 text-brand-700' : 'text-gray-500 hover:text-gray-900')}>
          {l}
        </button>
      ))}
    </div>
  )
}

/* -------------------------------- Portfolio -------------------------------- */

type SortKey = 'event' | 'move' | 'impacted' | 'open' | 'verdict'

/** The event title. Wembley is shortened; anything past a colon is dropped. */
function eventTitle(c: LogicChange) {
  if (c.id === WEMBLEY) return 'Event announcement at Wembley Stadium'
  return c.event.split(':')[0].trim()
}

/** Nights in a date label like "Fri 18 – Sun 20 Dec". */
function nightsIn(label: string) {
  const mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const found = [...label.matchAll(/(\d{1,2})(?:\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?/g)]
  if (!found.length || /next/i.test(label)) return undefined
  const first = found[0], last = found[found.length - 1]
  const lastMon = last[2] ?? found.find((m) => m[2])?.[2]
  if (!lastMon) return undefined
  const firstMon = first[2] ?? lastMon
  const day = (n: string, mon: string) => Date.UTC(2026, mons.indexOf(mon), Number(n))
  const count = Math.round((day(last[1], lastMon) - day(first[1], firstMon)) / 864e5) + 1
  return count > 0 && count < 32 ? count : undefined
}

function stayLine(c: LogicChange) {
  const dates = c.dates.replace(/\s*[–-]\s*/, ' – ')
  const n = nightsIn(c.dates)
  return n ? `${dates} · ${n} site ${n === 1 ? 'night' : 'nights'}` : dates
}

/** A rate increase pushes rate. A cut pushes volume. A flat change holds. */
function suggestedMove(c: LogicChange): 'Rate' | 'Volume' | 'Hold' {
  if (c.delta > 0) return 'Rate'
  if (c.delta < 0) return 'Volume'
  return 'Hold'
}

function Overview({ st, set }: P) {
  const pf = portfolioOf(st.portfolio)
  const k = pf.key
  const f = { whole: 1, london: 1.32, north: 0.88, midlands: 0.97, south: 0.9, ireland: 1.05, germany: 0.86 }[k] ?? 1
  const gapPct = parseFloat(pf.gap.split('·')[1].replace('−', '-').replace('%', ''))
  const revPct = +(gapPct * 0.82).toFixed(1)
  const revM = +((Math.abs(revPct) / 3.2) * 2.46 * (k === 'whole' ? 1 : Math.max(f, 0.55))).toFixed(2)
  const otb = +(79.4 + (gapPct >= 0 ? 2.2 : 0) + (f - 1) * 3).toFixed(1)
  const required = 82
  const occPts = +(otb - required).toFixed(1)
  const flex = +(-1.4 * (gapPct >= 0 ? -0.7 : 1) * Math.min(Math.max(f, 0.85), 1.15)).toFixed(1)
  const pace = +(-0.8 * (gapPct >= 0 ? -0.5 : 1) * Math.min(Math.max(f, 0.85), 1.15)).toFixed(1)
  const index = +(100 + gapPct * 0.46).toFixed(1)
  const kpis: { l: string; v: string; delta?: string; rest?: string; good?: boolean }[] = [
    { l: 'Revenue vs Forecast', v: `${revPct >= 0 ? '+' : '−'}£${Math.abs(revM).toFixed(2)}m`, delta: fmtPct(revPct), rest: 'vs forecast', good: revPct >= 0 },
    { l: 'Occupancy OTB', v: `${otb.toFixed(1)}%`, delta: fmtPts(occPts), rest: `vs ${required}% required`, good: occPts >= 0 },
    { l: 'Flex Rate vs LY', v: fmtPct(flex) },
    { l: 'Net Pace vs LY', v: fmtPts(pace) },
    { l: 'RevPAR Index vs Market', v: index.toFixed(1), delta: fmtPts(index - 100), rest: 'vs market', good: index >= 100 },
  ]
  const pool = estateHotels.filter((h) => inPortfolio(h, k))
  const ahead = pool.filter((h) => h.gap > 1).length, behind = pool.filter((h) => h.gap < -1).length, on = pool.length - ahead - behind
  const scale = pf.hotels / pool.length
  const marks = pool.map(offModelOf)
  const shown = (n: number) => (pool.length ? Math.round(n * scale) : 0)
  const volN = shown(marks.filter((m) => m.volume).length)
  const rateN = shown(marks.filter((m) => m.rate).length)
  const offPct = pool.length ? Math.round((marks.filter((m) => m.volume || m.rate).length / pool.length) * 100) : 0
  const hotelsN = shown(pool.length)

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <ChangesSection st={st} set={set} />
      <section className="flex flex-col gap-3">
        <div className="flex h-8 items-center">
          <h2 className="text-[19px] font-semibold tracking-tight text-gray-900">Metrics</h2>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2 flex flex-col gap-1 rounded-xl border border-gray-200 bg-surface p-3.5">
            <span className="eyebrow">Hotels vs RevPAR plan</span>
            <span className="text-[28px] leading-none font-semibold tracking-tight text-gray-900 tabular">{pf.hotels}<span className="ml-1.5 text-sm font-normal text-gray-500">hotels</span></span>
            <div className="mt-1"><StackedBar h="h-2" segs={[{ label: 'Ahead', value: Math.round(ahead * scale), tone: 'bg-emerald-500' }, { label: 'On plan', value: Math.round(on * scale), tone: 'bg-gray-300' }, { label: 'Behind', value: Math.round(behind * scale), tone: 'bg-red-400' }]} unit=" hotels" /></div>
          </div>
          {kpis.map((x) => (
            <div key={x.l} className="flex flex-col gap-1 rounded-xl border border-gray-200 bg-surface p-3.5">
              <span className="eyebrow">{x.l}</span>
              <span className="text-[22px] leading-none font-semibold tracking-tight text-gray-900 tabular">{x.v}</span>
              {x.delta && <span className="text-xs"><span className={cx('font-medium', x.good ? 'text-positive' : 'text-red-600')}>{x.delta}</span> <span className="text-gray-500">{x.rest}</span></span>}
            </div>
          ))}
          <div className="flex flex-col gap-1 rounded-xl border border-gray-200 bg-surface p-3.5">
            <span className="eyebrow">Off model</span>
            <span className="text-[22px] leading-none font-semibold tracking-tight text-gray-900 tabular">{offPct}%</span>
            <span className="text-xs text-gray-500">{volN + rateN} of {hotelsN} hotels adjusted</span>
            <span className="text-xs text-gray-500">{volN} volume · {rateN} rate</span>
          </div>
        </div>
      </section>
    </div>
  )
}

/* ----------------------------- Pricing changes ----------------------------- */

function SortHead({ k, label, sort, onSort, className }: { k: SortKey; label: string; sort: { k: SortKey; dir: 1 | -1 }; onSort: (k: SortKey) => void; className?: string }) {
  const active = sort.k === k
  const Icon = !active ? ArrowUpDown : sort.dir === 1 ? ArrowUp : ArrowDown
  return (
    <button onClick={() => onSort(k)} className={cx('eyebrow flex cursor-pointer items-center gap-1 whitespace-nowrap hover:text-gray-900', className, active && '!text-gray-900')}>
      {label}<Icon className="size-3" />
    </button>
  )
}

function ChangesSection({ st, set }: P) {
  const t = st.thresholds
  const [tab, setTab] = useState<'pending' | 'tracked' | 'auto'>('pending')
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'open', dir: -1 })
  // Tracked table: its own search, verdict filter and sort, so it holds up at 5 rows or 300.
  const [tq, setTq] = useState('')
  const [tverdict, setTverdict] = useState<string>('all')
  const [tsort, setTsort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'verdict', dir: -1 })
  const list = st.lchanges.filter((c) => inPortfolio(c, st.portfolio))
  const allMine = list.filter((c) => isMine(c, st.persona, t))
  const val = (c: LogicChange) => (sort.k === 'event' ? eventTitle(c) : sort.k === 'move' ? suggestedMove(c) : sort.k === 'impacted' ? impactedHotels(c.id) : openHours(c, st.clock))
  const mine = [...allMine].sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir })
  const onSort = (k: SortKey) => setSort((s) => (s.k === k ? { k, dir: (s.dir * -1) as 1 | -1 } : { k, dir: k === 'event' ? 1 : -1 }))
  const trackedList = list.filter((c) => st.tracked[c.id] != null).sort((a, b) => (a.id === WEMBLEY ? -1 : b.id === WEMBLEY ? 1 : 0))
  const sev = { 'Off track': 4, Behind: 3, 'Too early': 1, 'Not live yet': 1, 'On track': 0, Met: 0 } as const
  const trows = trackedList.map((c) => {
    const vd = verdictFor(c, st.clock)
    return { c, vd, review: strategyReviewFor(c, vd), due: (c.id === WEMBLEY || c.id === ABERDEEN) && st.clock === '14d' }
  })
  const verdictCounts = trows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.vd.v]: (m[r.vd.v] ?? 0) + 1 }), {})
  const tShown = trows
    .filter((r) => (tverdict === 'all' || r.vd.v === tverdict) && (!tq || `${r.c.hotel} ${r.c.event}`.toLowerCase().includes(tq.toLowerCase())))
    .sort((a, b) => {
      const key = (r: (typeof trows)[number]) => (tsort.k === 'event' ? r.c.hotel : (r.due ? 10 : 0) + sev[r.vd.v])
      const x = key(a), y = key(b)
      return (x < y ? -1 : x > y ? 1 : a.c.hotel.localeCompare(b.c.hotel)) * (x === y ? 1 : tsort.dir)
    })
  const onTsort = (k: SortKey) => setTsort((s0) => (s0.k === k ? { k, dir: (s0.dir * -1) as 1 | -1 } : { k, dir: k === 'event' ? 1 : -1 }))
  const tcols = 'grid-cols-[minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_104px_64px]'
  const auto4w = recentMoves.filter((m) => approvalNeed(m, t) === 'none').length
  const auto24 = Math.round(auto4w / 17)
  const open = (c: LogicChange, filter: AppState['lfilter'] | 'tracked') => {
    const p: Partial<AppState> = filter === 'tracked' ? { screen: 'changes', reviewTab: 'status', rfilter: 'tracked', selR: c.id } : { screen: 'approvals', selL: c.id, lfilter: filter, approveOpen: false }
    if (c.id === WEMBLEY && st.journey === 2 && st.jstep === 0) p.jstep = 1
    set(p)
  }
  const cols = 'grid-cols-[minmax(0,1fr)_10rem_7.25rem_6.5rem_6.25rem]'

  return (
    <section className="flex flex-col gap-3">
      <div className="flex h-8 items-center">
        <h2 className="text-[19px] font-semibold tracking-tight text-gray-900">Pricing changes</h2>
      </div>
      <div className="relative h-[480px] xl:h-auto xl:min-h-0 xl:flex-1"><Card className="absolute inset-0 flex flex-col p-5">
        <div className="flex-none self-start"><Seg items={[['pending', <>Needs my approval <span className="rounded-md bg-red-600 px-1.5 text-xs leading-5 font-semibold text-white tabular">{allMine.length}</span></>], ['tracked', <>Tracked <span className={cx('rounded-md px-1.5 text-xs leading-5 font-semibold tabular', tab === 'tracked' ? 'bg-brand-100 text-brand-700' : 'bg-gray-100 text-gray-700')}>{trackedList.length}</span></>], ['auto', 'Auto-applied']]} value={tab} onChange={setTab} /></div>

        <div className="-mx-2 mt-1 min-h-0 flex-1 overflow-y-auto px-2">
        {tab === 'pending' && (mine.length === 0 ? (
          <div className="py-10 text-center text-sm text-gray-500">Nothing waiting on you.</div>
        ) : (
          <div className="mt-3">
            <div className={cx('sticky top-0 z-10 grid items-center gap-3 border-b border-gray-100 bg-surface pt-2 pb-2', cols)}>
              <SortHead k="event" label="Event Spike" sort={sort} onSort={onSort} className="pl-1" />
              <SortHead k="move" label="Suggested Push" sort={sort} onSort={onSort} className="justify-end" />
              <SortHead k="impacted" label="Impacted" sort={sort} onSort={onSort} className="justify-end" />
              <SortHead k="open" label="Waiting" sort={sort} onSort={onSort} className="justify-end" />
              <span className="sr-only">Action</span>
            </div>
            {mine.map((c) => {
              return (
                <button key={c.id} onClick={() => open(c, 'mine')} className={cx('grid w-full cursor-pointer items-center gap-3 border-b border-gray-100 py-2.5 text-left text-sm last:border-b-0 hover:bg-gray-50', cols)}>
                  <span className="min-w-0 pl-1">
                    <span className="flex min-w-0 items-center gap-1.5 font-medium text-gray-900"><span className="min-w-0 truncate">{eventTitle(c)}</span>{c.urgent && <BellRing className="size-3.5 flex-none text-red-500" />}</span>
                    <span className="block truncate text-xs text-gray-500" title={c.hotel}>{stayLine(c)}</span>
                  </span>
                  <span className="text-right font-normal text-gray-900">{suggestedMove(c)}</span>
                  <span className="text-right font-normal text-gray-900 tabular">{impactedHotels(c.id)} hotels</span>
                  <span className="text-right text-gray-500 tabular">{openHours(c, st.clock)}h</span>
                  <span className="flex items-center justify-end gap-0.5 pr-1 text-[13px] font-medium text-brand-700"><span className="sr-only">Action. </span>Review <ChevronRight className="size-4" aria-hidden /></span>
                </button>
              )
            })}
          </div>
        ))}

        {tab === 'tracked' && (
          <div className="mt-3">
            <div className="flex flex-wrap items-center gap-2 pb-3">
              <label className="flex h-8 min-w-[180px] flex-1 items-center gap-2 rounded-lg border border-gray-200 bg-surface px-2.5 text-gray-400 focus-within:border-brand-400">
                <Search className="size-4 flex-none" />
                <input aria-label="Search tracked changes" value={tq} onChange={(e) => setTq(e.target.value)} placeholder="Search hotel or change" className="min-w-0 flex-1 bg-transparent text-[13px] text-gray-900 outline-none placeholder:text-gray-400" />
                {tq && <button aria-label="Clear search" onClick={() => setTq('')} className="cursor-pointer text-gray-400 hover:text-gray-700"><X className="size-4" /></button>}
              </label>
              <select aria-label="Filter by verdict" value={tverdict} onChange={(e) => setTverdict(e.target.value)} className="h-8 cursor-pointer rounded-lg border border-gray-200 bg-surface px-2 text-[13px] font-medium text-gray-800">
                <option value="all">All verdicts ({trows.length})</option>
                {(Object.keys(sev) as (keyof typeof sev)[]).filter((v) => verdictCounts[v]).map((v) => <option key={v} value={v}>{v} ({verdictCounts[v]})</option>)}
              </select>
              <span className="text-xs text-gray-500 tabular">{tShown.length === trows.length ? `${trows.length} tracked` : `${tShown.length} of ${trows.length}`}</span>
            </div>
            <div className={cx('sticky top-0 z-10 grid gap-3 border-b border-gray-100 bg-surface pt-1 pb-2', tcols)}>
              <SortHead k="event" label="Hotel" sort={tsort} onSort={onTsort} className="pl-1" />
              <span className="eyebrow">Intended</span>
              <span className="eyebrow">Actual</span>
              <SortHead k="verdict" label="Verdict" sort={tsort} onSort={onTsort} />
              <span className="eyebrow text-right">Next</span>
            </div>
            {tShown.length === 0 && (
              <div className="py-8 text-center text-sm text-gray-500">
                {trows.length === 0 ? 'No tracked changes.' : 'No tracked changes match.'}
                {trows.length > 0 && <button onClick={() => { setTq(''); setTverdict('all') }} className="ml-1.5 cursor-pointer font-medium text-brand-700 hover:underline">Clear filters</button>}
              </div>
            )}
            {tShown.map(({ c, vd, review, due }) => (
              <div key={c.id} className={cx('relative grid items-center gap-3 border-b border-gray-100 py-2.5 text-sm last:border-b-0 hover:bg-gray-50', tcols, due && 'bg-brand-50/60')}>
                <button onClick={() => open(c, 'tracked')} className="min-w-0 cursor-pointer pl-1 text-left after:absolute after:inset-0 after:content-['']">
                  <span className="flex items-center gap-2 font-medium text-gray-900"><span className={cx('size-2.5 flex-none rounded-full', ragDot[vd.rag])} /><span className="truncate">{c.hotel}</span></span>
                  <span className="mt-0.5 flex items-center gap-1.5 pl-[18px] text-xs text-gray-500"><span className="truncate">{c.event}</span>{due && <Badge variant="brand" dot>Reminder due</Badge>}</span>
                </button>
                <span className="line-clamp-2 text-xs text-gray-800">{c.intent ? intentShort(c.intent) : 'Not recorded'}</span>
                <span className={cx('line-clamp-2 text-xs font-medium', vd.rag === 'green' ? 'text-positive' : vd.rag === 'amber' ? 'text-amber-700' : vd.rag === 'red' ? 'text-red-600' : 'text-gray-600')}>{vd.actual}</span>
                <span><Badge variant={verdictTone[vd.v]}>{vd.v}</Badge></span>
                <span className="pr-1 text-right">
                  {review ? <button onClick={() => set({ screen: 'workspace', wsMode: 'compare', wsHotel: c.hotel, reviseOf: null, wsReturn: { screen: 'home' } })} title="Strategy review created automatically" className="relative z-10 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-brand-700 hover:underline"><TriangleAlert className="size-3.5 text-amber-600" />Adjust</button> : <span className="text-gray-300">–</span>}
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === 'auto' && (
          <div className="mt-4">
            <div className="text-[13px] text-gray-500">Applied by your decision logic without needing approval</div>
            <div className="mt-3 flex gap-10">
              {[['Past 24 hours', auto24], ['Past 4 weeks', auto4w]].map(([l, v]) => (
                <div key={l}>
                  <div className="text-[26px] leading-none font-semibold tracking-tight text-gray-900 tabular">{v}</div>
                  <div className="mt-1 text-xs text-gray-500">{l}</div>
                </div>
              ))}
            </div>
            <div className="mt-5"><StackedBar segs={[{ label: 'Towards rate', value: 61, tone: 'bg-amber-400' }, { label: 'Towards volume', value: 39, tone: 'bg-sky-400' }]} /></div>
          </div>
        )}
        </div>
      </Card></div>
    </section>
  )
}

/* -------------------------------- Performance ------------------------------ */

const relative = [3, 5, 10, 50, 100, 365]

const nameKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
const nightsFmt = (n: number) => n.toLocaleString('en-GB')

const groupCopy: Record<DummyGroupId, { mark: string; label: string; detail: string; next?: string; contradiction: boolean }> = {
  c1: { mark: '1', label: 'Rate is down but demand has not responded', detail: 'Flex rate is down, occupancy is behind, and pace is falling or holding.', next: 'Review price anchors', contradiction: true },
  c2: { mark: '2', label: 'Priced above current demand', detail: 'Flex rate is up, occupancy is behind, and pace is falling.', next: 'Review price bands and discounts', contradiction: true },
  c3: { mark: '3', label: 'Demand is strong but rate has not kept up', detail: 'Occupancy is ahead, and flex rate is flat or down.', next: 'Review rate position', contradiction: true },
  issue: { mark: 'N', label: 'Not a pricing issue', detail: 'Behind on occupancy or pace, with a flat flex rate. Useful to know, and not a contradiction.', contradiction: false },
  consistent: { mark: 'C', label: 'Consistent with the segment', detail: 'Occupancy, flex rate and pace tell the same story as the segment.', contradiction: false },
}

/** The names to show, and the real hotels a next step can open. Example names come first. */
function namesFor(pool: { name: string }[], group: DummyGroup) {
  const wanted = group.hotels ?? 0
  const used = new Set<string>()
  const display: string[] = []
  const build: string[] = []
  const take = (label: string, real?: string) => {
    display.push(label)
    if (real && !used.has(real)) { used.add(real); build.push(real) }
  }
  for (const name of group.names ?? []) {
    const match = pool.find((hotel) => !used.has(hotel.name) && nameKey(hotel.name).includes(nameKey(name)))
    take(name, match?.name)
  }
  for (const hotel of [...pool].sort((a, b) => a.name.localeCompare(b.name))) {
    if (display.length >= wanted) break
    if (used.has(hotel.name)) continue
    take(hotel.name, hotel.name)
  }
  return { display, build }
}

const segCols = 'grid grid-cols-[max-content_repeat(4,minmax(max-content,1fr))_1.25rem] items-center gap-x-6'
const patternCols = 'grid grid-cols-[minmax(0,1fr)_5.5rem_4.5rem_15.5rem] items-center gap-x-4'
type PerfKey = 'segment' | 'revenue' | 'occ' | 'flex' | 'pace'
type Direction = 'up' | 'flat' | 'down'

/** Green when the figure is up, black when it is flat or on track, red when it is down. */
function directionTone(direction: Direction) {
  return direction === 'up' ? 'text-positive' : direction === 'down' ? 'text-red-600' : 'text-gray-900'
}

function LineFigure({ primary, secondary, direction, label }: { primary: string; secondary?: string; direction: Direction; label: string }) {
  if (!secondary) {
    return (
      <span className={cx('justify-self-end whitespace-nowrap text-right font-semibold tabular', directionTone(direction))}>
        <span className="sr-only">{label}. </span>{primary}
      </span>
    )
  }
  return (
    <span className="justify-self-end whitespace-nowrap text-right tabular">
      <span className="sr-only">{label}. </span>
      <span className="font-semibold text-gray-900">{primary}</span>
      <span className={cx('ml-1.5 font-normal', directionTone(direction))}>({secondary})</span>
    </span>
  )
}

type PerfMode = 'rel' | 'range' | 'season'

function nightsOf(mode: PerfMode, days: number, from: string, to: string, seasonNights: number) {
  if (mode === 'rel') return days
  if (mode === 'season') return seasonNights
  const a = new Date(`${from}T00:00:00Z`).getTime()
  const b = new Date(`${to}T00:00:00Z`).getTime()
  if (Number.isNaN(a) || Number.isNaN(b)) return days
  return Math.max(1, Math.round(Math.abs(b - a) / 86400000) + 1)
}

/* ---------------------------------- Seasons --------------------------------- */

type SeasonBadge = 'Current' | 'Next' | 'Open'
type SeasonItem = { id: string; code: string; range: string; start: string; end: string; open?: boolean; badge?: SeasonBadge }
type SeasonGroup = { id: string; label: string; items: SeasonItem[] }

/** Commercial seasons. Win 3 2027/28 is still open, so its end is the same length as this year's Win 3. */
const seasonGroups: SeasonGroup[] = [
  { id: 'aut-2026', label: 'Autumn 2026', items: [
    { id: 'aut-b3-26', code: 'Aut B3', range: '27 Nov – 20 Dec', start: '2026-11-27', end: '2026-12-20', badge: 'Current' },
  ] },
  { id: 'win-2627', label: 'Winter 2026/27', items: [
    { id: 'win1-2627', code: 'Win 1', range: '21 Dec – 3 Jan', start: '2026-12-21', end: '2027-01-03', badge: 'Next' },
    { id: 'win2-2627', code: 'Win 2', range: '4 Jan – 4 Feb', start: '2027-01-04', end: '2027-02-04' },
    { id: 'win3-2627', code: 'Win 3', range: '5 Feb – 22 Feb', start: '2027-02-05', end: '2027-02-22' },
  ] },
  { id: 'spr-2027', label: 'Spring 2027', items: [
    { id: 'spr-a1', code: 'Spr A1', range: '23 Feb – 25 Mar', start: '2027-02-23', end: '2027-03-25' },
    { id: 'spr-a2', code: 'Spr A2', range: '26 Mar – 11 Apr', start: '2027-03-26', end: '2027-04-11' },
    { id: 'spr-b1', code: 'Spr B1', range: '12 Apr – 27 May', start: '2027-04-12', end: '2027-05-27' },
    { id: 'spr-b2', code: 'Spr B2', range: '28 May – 3 Jun', start: '2027-05-28', end: '2027-06-03' },
  ] },
  { id: 'sum-2027', label: 'Summer 2027', items: [
    { id: 'sum-a', code: 'Sum A', range: '4 Jun – 21 Jul', start: '2027-06-04', end: '2027-07-21' },
    { id: 'sum-b', code: 'Sum B', range: '22 Jul – 2 Sep', start: '2027-07-22', end: '2027-09-02' },
  ] },
  { id: 'aut-2027', label: 'Autumn 2027', items: [
    { id: 'aut-a1', code: 'Aut A1', range: '3 Sep – 18 Sep', start: '2027-09-03', end: '2027-09-18' },
    { id: 'aut-a2', code: 'Aut A2', range: '19 Sep – 23 Oct', start: '2027-09-19', end: '2027-10-23' },
    { id: 'aut-b1', code: 'Aut B1', range: '24 Oct – 30 Oct', start: '2027-10-24', end: '2027-10-30' },
    { id: 'aut-b2', code: 'Aut B2', range: '31 Oct – 27 Nov', start: '2027-10-31', end: '2027-11-27' },
    { id: 'aut-b3-27', code: 'Aut B3', range: '28 Nov – 20 Dec', start: '2027-11-28', end: '2027-12-20' },
  ] },
  { id: 'win-2728', label: 'Winter 2027/28', items: [
    { id: 'win1-2728', code: 'Win 1', range: '21 Dec – 3 Jan', start: '2027-12-21', end: '2028-01-03' },
    { id: 'win2-2728', code: 'Win 2', range: '4 Jan – 4 Feb', start: '2028-01-04', end: '2028-02-04' },
    { id: 'win3-2728', code: 'Win 3', range: 'from 5 Feb 2028', start: '2028-02-05', end: '2028-02-22', open: true, badge: 'Open' },
  ] },
]

const seasonItems = seasonGroups.flatMap((g) => g.items)
const seasonById = new Map(seasonItems.map((s) => [s.id, s]))
const CURRENT_SEASON = 'aut-b3-26'
const NEXT_SEASON = 'win1-2627'
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function fmtDay(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

function daySpan(start: string, end: string) {
  const a = new Date(`${start}T00:00:00Z`).getTime()
  const b = new Date(`${end}T00:00:00Z`).getTime()
  return Math.max(1, Math.round((b - a) / 86400000) + 1)
}

function seasonWindow(ids: string[]) {
  const items = ids.map((id) => seasonById.get(id)).filter((s): s is SeasonItem => !!s)
  if (!items.length) return { label: 'No season selected', nights: 1, summary: 'Select' }
  const start = [...items].sort((a, b) => (a.start < b.start ? -1 : 1))[0]
  const latest = [...items].sort((a, b) => (a.start > b.start ? -1 : 1))[0]
  const end = [...items].sort((a, b) => (a.end > b.end ? -1 : 1))[0]
  const label = items.length === 1 && latest.open ? latest.range : latest.open && latest.end === end.end ? `${fmtDay(start.start)} onwards` : `${fmtDay(start.start)} – ${fmtDay(end.end)}`
  const summary = items.length === 1 ? `${items[0].code} · ${items[0].range}` : seasonGroups.some((g) => g.items.length === items.length && g.items.every((s) => ids.includes(s.id))) ? seasonGroups.find((g) => g.items.every((s) => ids.includes(s.id)) && g.items.length === items.length)!.label : `${items.length} seasons`
  return { label, nights: daySpan(start.start, end.end), summary }
}

function CheckBox({ state }: { state: 'on' | 'off' | 'some' }) {
  const on = state !== 'off'
  return (
    <span className={cx('flex size-4 flex-none items-center justify-center rounded-[4px] border', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-gray-300 bg-surface')}>
      {state === 'on' && <Check className="size-3" strokeWidth={3} />}
      {state === 'some' && <Minus className="size-3" strokeWidth={3} />}
    </span>
  )
}

function SeasonBadgePill({ badge }: { badge: SeasonBadge }) {
  return <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-medium', badge === 'Current' ? 'bg-brand-50 text-brand-700' : 'border border-gray-300 text-gray-600')}>{badge}</span>
}

function SeasonFilter({ selected, onChange }: { selected: string[]; onChange: (ids: string[]) => void }) {
  const { open, setOpen, wrap, trigger } = useMenu()
  const [place, setPlace] = useState({ top: 0, right: 0, maxH: 480, up: false })
  useEffect(() => {
    if (!open) return
    const placeIt = () => {
      const r = trigger.current?.getBoundingClientRect()
      if (!r) return
      const below = window.innerHeight - r.bottom - 16
      const above = r.top - 16
      const up = below < 320 && above > below
      setPlace({ top: up ? r.top : r.bottom, right: window.innerWidth - r.right, maxH: Math.max(240, Math.min(520, up ? above : below)), up })
    }
    placeIt()
    window.addEventListener('resize', placeIt)
    window.addEventListener('scroll', placeIt, true)
    return () => { window.removeEventListener('resize', placeIt); window.removeEventListener('scroll', placeIt, true) }
  }, [open, trigger])
  const picked = new Set(selected)
  const win = seasonWindow(selected)
  const same = (ids: string[]) => ids.length === selected.length && ids.every((id) => picked.has(id))
  const toggle = (id: string) => onChange(picked.has(id) ? selected.filter((x) => x !== id) : [...selected, id])
  const toggleGroup = (group: SeasonGroup) => {
    const ids = group.items.map((s) => s.id)
    const all = ids.every((id) => picked.has(id))
    onChange(all ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])])
  }
  return (
    <div ref={wrap} className="relative">
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-surface px-2.5 text-[13px] hover:border-gray-300">
        <span className="text-gray-500">Season</span>
        <span className="font-medium text-gray-900">{win.summary}</span>
        <ChevronDown className={cx('size-4 text-gray-500 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div role="dialog" aria-label="Season" className="z-30 flex w-[420px] flex-col overflow-hidden rounded-xl border border-gray-200 bg-surface shadow-lg" style={{ position: 'fixed', right: place.right, maxHeight: place.maxH, ...(place.up ? { bottom: window.innerHeight - place.top + 8 } : { top: place.top + 8 }) }}>
          <div className="flex gap-2 border-b border-gray-100 p-3">
            <button type="button" onClick={() => onChange([CURRENT_SEASON])} className={cx('h-8 cursor-pointer rounded-full border px-3 text-[13px] font-medium', same([CURRENT_SEASON]) ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 text-gray-700 hover:border-gray-300')}>Current season</button>
            <button type="button" onClick={() => onChange([NEXT_SEASON])} className={cx('h-8 cursor-pointer rounded-full border px-3 text-[13px] font-medium', same([NEXT_SEASON]) ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 text-gray-700 hover:border-gray-300')}>Next season</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {seasonGroups.map((group) => {
              const ids = group.items.map((s) => s.id)
              const n = ids.filter((id) => picked.has(id)).length
              const state = n === 0 ? 'off' : n === ids.length ? 'on' : 'some'
              return (
                <div key={group.id}>
                  <button type="button" role="checkbox" aria-checked={state === 'some' ? 'mixed' : state === 'on'} onClick={() => toggleGroup(group)} className="flex w-full cursor-pointer items-center gap-3 bg-gray-50 px-3 py-2.5 text-left">
                    <CheckBox state={state} />
                    <span className="font-semibold text-gray-900">{group.label}</span>
                    <span className="ml-auto text-xs text-gray-500">{group.items.length} {group.items.length === 1 ? 'season' : 'seasons'}</span>
                  </button>
                  {group.items.map((item) => (
                    <button key={item.id} type="button" role="checkbox" aria-checked={picked.has(item.id)} onClick={() => toggle(item.id)} className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 pl-8 text-left hover:bg-gray-50">
                      <CheckBox state={picked.has(item.id) ? 'on' : 'off'} />
                      <span className="w-14 font-semibold text-gray-900">{item.code}</span>
                      <span className="text-sm text-gray-500">{item.range}</span>
                      {item.badge && <span className="ml-auto"><SeasonBadgePill badge={item.badge} /></span>}
                    </button>
                  ))}
                </div>
              )
            })}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-gray-200 px-3 py-2.5">
            <span className="text-[13px] text-gray-600">{win.label}</span>
            <button type="button" onClick={() => onChange([])} className="cursor-pointer text-[13px] font-medium text-brand-700 hover:underline">Clear</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Zero on the default 10-night window, so those figures stay the trading position. Other windows shift them. */
function swing(segment: string, period: string, span: number) {
  if (period === 'd10') return 0
  return ((hash(segment + '|' + period) % 1000) / 999 - 0.5) * span
}

function moneyGap(thousands: number) {
  const abs = Math.abs(thousands)
  const sign = thousands >= 0 ? '+' : '−'
  if (abs >= 1000) return `${sign}£${(abs / 1000).toFixed(1)}m`
  if (abs >= 10) return `${sign}£${Math.round(abs)}k`
  return `${sign}£${abs.toFixed(1)}k`
}

function windowOf(row: SegmentRow, period: string, nights: number) {
  const s = (span: number) => swing(row.segment, period, span)
  const revPct = Math.round((row.t.gap + s(2.4)) * 10) / 10
  const avg = row.hotels.reduce((sum, hotel) => sum + hotel.revpar, 0) / row.hotels.length
  const revK = (avg * 46 * row.hotels.length * nights * revPct) / 100 / 1000
  const occGap = Math.round((row.t.occYoY + s(1.8)) * 10) / 10
  const otb = Math.round(Math.min(99, Math.max(40, row.t.fcst + s(4))))
  const flex = Math.round((row.t.flexYoY + s(1.4)) * 10) / 10
  const pace = Math.round((row.t.paceYoY + s(1.4)) * 10) / 10
  return { revPct, revK, otb, occGap, flex, pace }
}

function occDir(pts: number): Direction {
  const state = occStateOf(pts)
  return state === 'Ahead' ? 'up' : state === 'Behind' ? 'down' : 'flat'
}
function flexDir(pct: number): Direction {
  const state = flexStateOf(pct)
  return state === 'Up' ? 'up' : state === 'Back' ? 'down' : 'flat'
}
function paceDir(pts: number): Direction {
  const state = paceStateOf(pts)
  return state === 'Gaining' ? 'up' : state === 'Falling' ? 'down' : 'flat'
}

function PerfSort({ k, label, hint, sort, onSort, className }: { k: PerfKey; label: string; hint?: string; sort: { k: PerfKey; dir: 1 | -1 }; onSort: (k: PerfKey) => void; className?: string }) {
  const active = sort.k === k
  const Icon = !active ? ArrowUpDown : sort.dir === 1 ? ArrowUp : ArrowDown
  return (
    <button type="button" title={hint} onClick={() => onSort(k)} className={cx('group eyebrow inline-flex items-center whitespace-nowrap hover:text-gray-900', className, active && '!text-gray-900')}>
      <span>{label}</span>
      <Icon className={cx('size-3 flex-none', active ? 'ml-1 opacity-100' : 'ml-0 w-0 opacity-0 group-hover:ml-1 group-hover:w-3 group-hover:opacity-100')} aria-hidden />
    </button>
  )
}

/** Location types only. Each heading sorts the rows, and the window changes the four figures. */
function PerformanceSection({ st, set }: P) {
  const [sort, setSort] = useState<{ k: PerfKey; dir: 1 | -1 }>({ k: 'revenue', dir: 1 })
  const [mode, setMode] = useState<PerfMode>('rel')
  const [days, setDays] = useState(10)
  const [from, setFrom] = useState('2026-12-14')
  const [to, setTo] = useState('2026-12-31')
  const [seasons, setSeasons] = useState<string[]>([CURRENT_SEASON])
  const [openSeg, setOpenSeg] = useState<Segment | null>(null)

  const season = seasonWindow(seasons)
  const period = mode === 'rel' ? `d${days}` : mode === 'range' ? `${from}-${to}` : `s:${[...seasons].sort().join(',')}`
  const nights = nightsOf(mode, days, from, to, season.nights)
  const rows = segmentRows(estateHotels.filter((h) => inPortfolio(h, st.portfolio)))
  const onSort = (k: PerfKey) => setSort((s) => (s.k === k ? { k, dir: (s.dir * -1) as 1 | -1 } : { k, dir: k === 'segment' ? 1 : -1 }))
  const shownSeg = rows
    .map((row) => ({ row, m: windowOf(row, period, nights) }))
    .sort((a, b) => {
      const pick = (item: { row: SegmentRow; m: ReturnType<typeof windowOf> }) => (sort.k === 'segment' ? item.row.segment : sort.k === 'revenue' ? item.m.revPct : sort.k === 'occ' ? item.m.occGap : sort.k === 'flex' ? item.m.flex : item.m.pace)
      const x = pick(a), y = pick(b)
      return (x < y ? -1 : x > y ? 1 : a.row.segment.localeCompare(b.row.segment)) * sort.dir
    })

  const explore = () => set({ screen: 'workspace', wsMode: 'explore', wsScope: [], wsPicked: [], reviseOf: null, wsReturn: null, wsFilter: { ...st.wsFilter, view: null, q: '', stats: [], tiers: [], countries: [], regions: [], cities: [], segments: [] } })
  const buildFor = (names: string[]) => set({ screen: 'workspace', wsMode: 'rates', wsFrom: null, wsGroup: names, wsPicked: names, wsScope: [], reviseOf: null, wsReturn: null, ...(st.journey === 1 && st.jstep < 2 ? { jstep: 2 } : {}) })

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[19px] font-semibold tracking-tight text-gray-900">Performance</h2>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <Seg items={[['rel', 'From now'], ['range', 'Date range'], ['season', 'Season']]} value={mode} onChange={setMode} />
          {mode === 'rel' ? (
            <Seg items={relative.map((d) => [d, `${d}d`] as [number, string])} value={days} onChange={setDays} />
          ) : mode === 'range' ? (
            <span className="flex items-center gap-1.5 text-[13px] text-gray-500">
              <input aria-label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 rounded-lg border border-gray-200 bg-surface px-2 text-[13px] text-gray-800" />–
              <input aria-label="To date" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 rounded-lg border border-gray-200 bg-surface px-2 text-[13px] text-gray-800" />
            </span>
          ) : (
            <SeasonFilter selected={seasons} onChange={setSeasons} />
          )}
          <button onClick={explore} className="flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-brand-700 hover:bg-brand-50">View all in Workspace <ArrowRight className="size-4" /></button>
        </div>
      </div>

      <Card className="overflow-x-auto p-5">
          <div className={segCols}>
            <div className="col-span-full grid grid-cols-subgrid items-center border-b border-gray-200 pb-2">
              <PerfSort k="segment" label="Location type" sort={sort} onSort={onSort} />
              <PerfSort k="revenue" label="Revenue vs Forecast" sort={sort} onSort={onSort} className="justify-self-end" />
              <PerfSort k="occ" label="Occupancy OTB vs required" hint="On the books" sort={sort} onSort={onSort} className="justify-self-end" />
              <PerfSort k="flex" label="Flex Rate vs LY" sort={sort} onSort={onSort} className="justify-self-end" />
              <PerfSort k="pace" label="Net Pace vs LY" sort={sort} onSort={onSort} className="justify-self-end" />
              <span />
            </div>
            {shownSeg.length === 0 && <div className="py-8 text-center text-sm text-gray-500">No location types in this portfolio.</div>}
            {shownSeg.map(({ row, m }) => {
              const { segment, hotels } = row
              const openRow = openSeg === segment
              const dummy = segmentDummy[segment]
              const useDummy = !!dummy && dummy.hotels === hotels.length
              const totalNights = hotels.length * SITE_NIGHT_WINDOW
              const groups = (useDummy ? dummy.groups : [{ id: 'consistent' as const, siteNights: totalNights }]).map((group) => ({ ...group, ...groupCopy[group.id], ...namesFor(hotels, group) }))
              const nights = groups.reduce((sum, group) => sum + group.siteNights, 0)
              if (import.meta.env.DEV && nights !== totalNights) throw new Error(`${segment}: ${nights} site nights, expected ${totalNights}`)
              const parts = groups.filter((group) => group.siteNights > 0)
              const conflicts = parts.filter((group) => group.contradiction)
              const also = parts.filter((group) => !group.contradiction).map((group) => group.id === 'issue'
                ? `${nightsFmt(group.siteNights)} site nights are not a pricing issue${group.hotels ? ` (${group.hotels} ${group.hotels === 1 ? 'hotel' : 'hotels'})` : ''}`
                : `${nightsFmt(group.siteNights)} consistent with the segment`).join(' · ')
              const revDir = m.revPct >= 0.4 ? 'up' : m.revPct <= -0.4 ? 'down' : 'flat'
              return (
                <Fragment key={segment}>
                  <button type="button" aria-expanded={openRow} onClick={() => setOpenSeg(openRow ? null : segment)} className="col-span-full grid cursor-pointer grid-cols-subgrid items-center border-b border-gray-100 py-2.5 text-left text-sm hover:bg-gray-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-gray-900">{segment}</span>
                      <span className="block truncate text-[11px] text-gray-500">{hotels.length} {hotels.length === 1 ? 'hotel' : 'hotels'}</span>
                    </span>
                    <LineFigure primary={moneyGap(m.revK)} secondary={fmtPct(m.revPct)} direction={revDir} label={revDir === 'up' ? 'Ahead' : revDir === 'down' ? 'Behind' : 'On track'} />
                    <LineFigure primary={`${m.otb}%`} secondary={fmtPts(m.occGap)} direction={occDir(m.occGap)} label={occStateOf(m.occGap)} />
                    <LineFigure primary={fmtPct(m.flex)} direction={flexDir(m.flex)} label={flexStateOf(m.flex) === 'Back' ? 'Down' : flexStateOf(m.flex)} />
                    <LineFigure primary={fmtPts(m.pace)} direction={paceDir(m.pace)} label={paceStateOf(m.pace)} />
                    <ChevronRight className={cx('size-4 justify-self-end text-gray-400 transition-transform', openRow && 'rotate-90')} />
                  </button>
                  {openRow && (conflicts.length > 0 || also) && (
                    <div className="col-span-full mb-2 rounded-lg bg-gray-50 px-3 py-3">
                      {conflicts.length > 0 && (
                        <div>
                          <div className={cx(patternCols, 'border-b border-gray-200 pb-1.5')}>
                            <span className="eyebrow">Pattern</span>
                            <span className="eyebrow text-right">Site nights</span>
                            <span className="eyebrow text-right">Hotels</span>
                            <span className="eyebrow">Action</span>
                          </div>
                          {conflicts.map((group) => (
                            <div key={group.id} className={cx(patternCols, 'border-b border-gray-200/80 py-2.5 text-sm last:border-b-0')}>
                              <span className="min-w-0">
                                <span className="font-medium text-gray-900">{group.mark}. {group.label}</span>
                                <span className="mt-0.5 block text-xs text-gray-500">{group.detail}</span>
                              </span>
                              <span className="text-right font-medium text-gray-900 tabular">{nightsFmt(group.siteNights)}</span>
                              <span className="text-right text-gray-700 tabular">{group.hotels ?? '—'}</span>
                              {group.next && group.build.length > 0 ? <button type="button" onClick={() => buildFor(group.build)} className="cursor-pointer text-left text-[13px] font-medium text-brand-700 hover:underline">{group.next}</button> : <span />}
                            </div>
                          ))}
                        </div>
                      )}
                      {also && <p className={cx('text-xs text-gray-500', conflicts.length > 0 && 'mt-2.5')}>Also: {also}</p>}
                    </div>
                  )}
                </Fragment>
              )
            })}
          </div>
      </Card>
    </section>
  )
}
