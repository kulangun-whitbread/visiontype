import { Fragment, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpDown, BellRing, ChevronRight, Info, TriangleAlert } from 'lucide-react'
import { plainEvent, type AppState, type SetState } from '../data'
import { ABERDEEN, hash, effStatus, estateHotels, impactedHotels, inPortfolio, intentShort, isMine, openHours, portfolioOf, sortChanges, WEMBLEY, type LogicChange } from '../flow'
import { Badge, BaselineControl, Card, cx } from '../components/ui'
import PeriodPicker from '../components/PeriodPicker'
import { StackedBar } from '../components/charts'
import { fmtPct, fmtPts, segmentRows, type Segment, type SegmentRow } from '../insights'
import { SITE_NIGHT_WINDOW, segmentDummy, type DummyGroup, type DummyGroupId } from '../segmentDummy'
import { periodNights } from '../period'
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

/** The event title. Anything past a colon is dropped. */
function eventTitle(c: LogicChange) {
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
  const fcst = st.baseline === 'fcst'
  const revShowPct = fcst ? revPct : +(-revPct * 0.4 + 1.3).toFixed(1)
  const revShowM = fcst ? revM : +((Math.abs(revShowPct) / 3.2) * 2.46 * (k === 'whole' ? 1 : Math.max(f, 0.55))).toFixed(2)
  const occShow = fcst ? occPts : +(occPts + 2.1).toFixed(1)
  const flexShow = fcst ? +(-flex * 0.55 + 0.8).toFixed(1) : flex
  const paceShow = fcst ? +(pace * -0.8 - 0.5).toFixed(1) : pace
  const vs = fcst ? 'vs forecast' : 'vs last year'
  const kpis: { l: string; v: string; delta?: string; rest?: string; good?: boolean }[] = [
    { l: fcst ? 'Revenue vs Forecast' : 'Revenue vs last year', v: `${revShowPct >= 0 ? '+' : '−'}£${Math.abs(revShowM).toFixed(2)}m`, delta: fmtPct(revShowPct), rest: vs, good: revShowPct >= 0 },
    { l: fcst ? 'Occupancy vs forecast' : 'Occupancy vs last year', v: `${otb.toFixed(1)}%`, delta: fmtPts(occShow), rest: vs, good: occShow >= 0 },
    { l: fcst ? 'Flex Rate vs forecast' : 'Flex Rate vs LY', v: fmtPct(flexShow) },
    { l: fcst ? 'Net Pace vs forecast' : 'Net Pace vs LY', v: fmtPts(paceShow) },
    { l: 'RevPAR Index vs Market', v: index.toFixed(1), delta: fmtPts(index - 100), rest: 'vs market', good: index >= 100 },
  ]
  const pool = estateHotels.filter((h) => inPortfolio(h, k))
  const ahead = pool.filter((h) => h.gap > 1).length, behind = pool.filter((h) => h.gap < -1).length, on = pool.length - ahead - behind
  const scale = pf.hotels / pool.length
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
            <span className="eyebrow">Off model adjusted</span>
            <span className="flex items-baseline gap-2">
              <span className="text-[22px] leading-none font-semibold tracking-tight text-gray-900 tabular">40%</span>
              <span className="text-xs font-normal text-gray-500 tabular">372/932 hotels</span>
            </span>
            <span className="text-xs font-normal text-gray-500">Volume: 286 · Rate: 86</span>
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
    .filter((r) => tverdict === 'all' || r.vd.v === tverdict)
    .sort((a, b) => {
      const key = (r: (typeof trows)[number]) => (tsort.k === 'event' ? r.c.hotel : (r.due ? 10 : 0) + sev[r.vd.v])
      const x = key(a), y = key(b)
      return (x < y ? -1 : x > y ? 1 : a.c.hotel.localeCompare(b.c.hotel)) * (x === y ? 1 : tsort.dir)
    })
  const onTsort = (k: SortKey) => setTsort((s0) => (s0.k === k ? { k, dir: (s0.dir * -1) as 1 | -1 } : { k, dir: k === 'event' ? 1 : -1 }))
  const tcols = 'grid-cols-[minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_104px_64px]'
  const autoDay = list.filter((c) => effStatus(c, t) === 'auto' && c.hrs < 24).slice(0, 31)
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
        <div className="flex-none self-start"><Seg items={[['pending', <>Needs my approval <span className="rounded-md bg-red-600 px-1.5 text-xs leading-5 font-semibold text-white tabular">{allMine.length}</span></>], ['tracked', <>Tracked <span className={cx('rounded-md px-1.5 text-xs leading-5 font-semibold tabular', tab === 'tracked' ? 'bg-brand-100 text-brand-700' : 'bg-gray-100 text-gray-700')}>{trackedList.length}</span></>], ['auto', <>Auto-applied <span className={cx('rounded-md px-1.5 text-xs leading-5 font-semibold tabular', tab === 'auto' ? 'bg-brand-100 text-brand-700' : 'bg-gray-100 text-gray-700')}>{autoDay.length}</span></>]]} value={tab} onChange={setTab} /></div>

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
                {trows.length > 0 && <button onClick={() => setTverdict('all')} className="ml-1.5 cursor-pointer font-medium text-brand-700 hover:underline">Clear filters</button>}
              </div>
            )}
            {tShown.map(({ c, vd, review, due }) => (
              <div key={c.id} className={cx('relative grid items-center gap-3 border-b border-gray-100 py-2.5 text-sm last:border-b-0 hover:bg-gray-50', tcols, due && 'bg-brand-50/60')}>
                <button onClick={() => open(c, 'tracked')} className="min-w-0 cursor-pointer pl-1 text-left after:absolute after:inset-0 after:content-['']">
                  <span className="flex items-center gap-2 font-medium text-gray-900"><span className={cx('size-2.5 flex-none rounded-full', ragDot[vd.rag])} /><span className="truncate">{c.hotel}</span></span>
                  <span className="mt-0.5 flex items-center gap-1.5 pl-[18px] text-xs text-gray-500"><span className="truncate">{plainEvent(c.event)}</span>{due && <Badge variant="brand" dot>Reminder due</Badge>}</span>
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
          <div className="mt-3">
            <div className="pb-2 text-[13px] text-gray-500">Showing changes applied in the past 24 hours.</div>
            <div className={cx('sticky top-0 z-10 grid items-center gap-3 border-b border-gray-100 bg-surface pt-2 pb-2', cols)}>
              <span className="eyebrow pl-1">Event Spike</span>
              <span className="eyebrow text-right">Suggested Push</span>
              <span className="eyebrow text-right">Impacted</span>
              <span className="eyebrow text-right">Applied</span>
              <span className="sr-only">Action</span>
            </div>
            {autoDay.map((c) => (
              <button key={c.id} onClick={() => open(c, 'auto')} className={cx('grid w-full cursor-pointer items-center gap-3 border-b border-gray-100 py-2.5 text-left text-sm last:border-b-0 hover:bg-gray-50', cols)}>
                <span className="min-w-0 pl-1">
                  <span className="block truncate font-medium text-gray-900">{eventTitle(c)}</span>
                  <span className="block truncate text-xs text-gray-500" title={c.hotel}>{stayLine(c)}</span>
                </span>
                <span className="text-right font-normal text-gray-900">{suggestedMove(c)}</span>
                <span className="text-right font-normal text-gray-900 tabular">{impactedHotels(c.id)} hotels</span>
                <span className="text-right text-gray-500 tabular">{openHours(c, st.clock)}h</span>
                <span className="flex items-center justify-end gap-0.5 pr-1 text-[13px] font-medium text-brand-700">Review <ChevronRight className="size-4" aria-hidden /></span>
              </button>
            ))}
          </div>
        )}
        </div>
      </Card></div>
    </section>
  )
}

/* -------------------------------- Performance ------------------------------ */

const nameKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
const nightsFmt = (n: number) => n.toLocaleString('en-GB')

const groupCopy: Record<DummyGroupId, { mark: string; label: string; detail: string; next?: string; contradiction: boolean }> = {
  c1: { mark: '1', label: 'Rate has dropped for hotels but demand has not responded', detail: 'Flex rate is down, occupancy is behind, and pace is falling or holding.', next: 'Review price anchors', contradiction: true },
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

const segCols = 'grid w-full grid-cols-[max-content_max-content_max-content_max-content_max-content_max-content_1.25rem] items-center justify-between gap-x-6'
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

/** Zero on the default window, so those figures stay the trading position. A chosen period shifts them. */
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

/** Share of hotels under, in line with, or over the base rate. Under and over are each capped at 20 for the bar. */
function healthShare(segment: string, period: string, salt: string) {
  const h = Math.abs(hash(`${segment}|ph|${period || 'd10'}|${salt}`))
  const under = 4 + (h % 14)
  const over = 2 + (Math.floor(h / 17) % 12)
  return { under, over, inline: 100 - under - over }
}

function pricingHealth(segment: string, period: string) {
  return { mw: healthShare(segment, period, 'mw'), we: healthShare(segment, period, 'we') }
}

/** 3.2px per 1%, capped at 20% so the grey middle is not to scale. */
function endWidth(n: number) {
  return Math.max(24, Math.round(3.2 * Math.min(n, 20)))
}

function HealthBar({ label, full, under, inline, over }: { label: string; full: string; under: number; inline: number; over: number }) {
  const underSolid = under >= 12
  const overSolid = over >= 10
  const tile = 'flex items-center justify-center rounded text-[10.5px] leading-none tabular'
  return (
    <span className="flex items-center gap-1.5" aria-label={`${full}: ${under}% underpriced, ${inline}% in line, ${over}% overpriced`}>
      <span className="w-5 flex-none text-[10.5px] font-medium text-gray-400">{label}</span>
      <span className="flex h-4 w-[190px] gap-0.5">
        <span style={{ width: endWidth(under) }} className={cx(tile, underSolid ? 'bg-[#B3600A] font-bold text-white' : 'bg-[#F3D9BC] font-semibold text-[#7E430A]')}>{under}%</span>
        <span className={cx(tile, 'min-w-0 flex-1 bg-[#ECEEF1] font-medium text-[#5B6270]')}>{inline}%</span>
        <span style={{ width: endWidth(over) }} className={cx(tile, overSolid ? 'bg-[#2F62B3] font-bold text-white' : 'bg-[#D3E0F5] font-semibold text-[#1F4C93]')}>{over}%</span>
      </span>
    </span>
  )
}

const healthGlossary: [string, string][] = [
  ['Pricing health', 'The percentage of hotels priced below, in line with or above the base rate.'],
  ['Under', 'Priced below the base rate.'],
  ['In line', 'Priced at or close to the base rate.'],
  ['Over', 'Priced above the base rate.'],
  ['MW', 'Midweek: Monday to Friday.'],
  ['WE', 'Weekend: Saturday and Sunday.'],
]

/** Fixed so the table’s horizontal scroll does not clip it. */
function HealthTip({ children, className }: { children: ReactNode; className?: string }) {
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean } | null>(null)
  const place = (el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    setPos({
      top: r.top > 280 ? r.top - 8 : r.bottom + 8,
      left: Math.max(12, Math.min(r.left, window.innerWidth - 300)),
      above: r.top > 280,
    })
  }
  return (
    <span
      className={className}
      onMouseEnter={(e) => place(e.currentTarget)}
      onMouseLeave={() => setPos(null)}
      onFocus={(e) => place(e.currentTarget)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPos(null) }}
    >
      {children}
      {pos && (
        <span role="tooltip" className="pointer-events-none fixed z-50 w-72 rounded-lg bg-ink px-3 py-2.5 text-white shadow-lg" style={{ left: pos.left, top: pos.top, transform: pos.above ? 'translateY(-100%)' : undefined }}>
          {healthGlossary.map(([term, meaning]) => (
            <span key={term} className="mt-2 block first:mt-0">
              <span className="block text-[12px] font-semibold leading-4">{term}</span>
              <span className="block text-[11.5px] leading-snug text-white/75">{meaning}</span>
            </span>
          ))}
        </span>
      )}
    </span>
  )
}

function PricingHealth({ mw, we }: { mw: { under: number; inline: number; over: number }; we: { under: number; inline: number; over: number } }) {
  return (
    <span className="flex flex-col gap-[3px] justify-self-end py-0.5">
      <HealthBar label="MW" full="Midweek" {...mw} />
      <HealthBar label="WE" full="Weekend" {...we} />
    </span>
  )
}

function HealthKey() {
  const item = (swatch: string, text: string, label: string) => (
    <span className={cx('inline-flex items-center gap-1 text-[10px] font-semibold tracking-[0.06em] uppercase', text)}>
      <span className={cx('size-2 rounded-[2px]', swatch)} aria-hidden />
      {label}
    </span>
  )
  return (
    <span className="inline-flex items-center gap-2" aria-label="Underpriced, in line with the base rate, overpriced">
      {item('bg-[#B3600A]', 'text-[#B3600A]', 'Under')}
      {item('bg-[#C5CAD3]', 'text-[#5B6270]', 'In line')}
      {item('bg-[#2F62B3]', 'text-[#2F62B3]', 'Over')}
    </span>
  )
}

function windowOf(row: SegmentRow, period: string, nights: number, baseline: 'ly' | 'fcst') {
  const s = (span: number) => swing(row.segment, period || 'd10', span)
  const avg = row.hotels.reduce((sum, hotel) => sum + hotel.revpar, 0) / row.hotels.length
  const fcst = baseline === 'fcst'
  const revPct = Math.round(((fcst ? row.t.gap : row.t.revLyPct) + s(fcst ? 2.4 : 2.2)) * 10) / 10
  const revK = (avg * 46 * row.hotels.length * nights * revPct) / 100 / 1000
  const occGap = Math.round(((fcst ? row.t.occFcst : row.t.occYoY) + s(fcst ? 1.6 : 1.8)) * 10) / 10
  const otb = Math.round(Math.min(99, Math.max(40, row.t.fcst + s(4))))
  const flex = Math.round(((fcst ? row.t.flexFcst : row.t.flexYoY) + s(fcst ? 1.2 : 1.4)) * 10) / 10
  const pace = Math.round(((fcst ? row.t.paceFcst : row.t.paceYoY) + s(fcst ? 1.2 : 1.4)) * 10) / 10
  return { revPct, revK, otb, occGap, flex, pace, health: pricingHealth(row.segment, period) }
}

/** About 45% behind, 5% flat and 50% ahead, without turning the strongest and weakest results around. */
function balanceMix(items: { m: ReturnType<typeof windowOf> }[]) {
  const keys = ['revPct', 'occGap', 'flex', 'pace'] as const
  const cells = items.flatMap((item, i) => keys.map((k) => ({ i, k, n: item.m[k] })))
  cells.sort((a, b) => a.n - b.n || a.i - b.i)
  const redN = Math.round(cells.length * 0.45)
  const flatN = Math.round(cells.length * 0.05)
  cells.forEach((cell, rank) => {
    const m = items[cell.i].m
    if (rank < redN) {
      if (cell.n >= 0) m[cell.k] = -0.4
    } else if (rank < redN + flatN) {
      m[cell.k] = 0
    } else if (cell.n <= 0) {
      m[cell.k] = Math.round((Math.abs(cell.n) + 0.4) * 10) / 10
    }
    if (cell.k === 'revPct' && m.revPct !== cell.n && cell.n !== 0) m.revK = (m.revK / cell.n) * m.revPct
    else if (cell.k === 'revPct' && m.revPct === 0) m.revK = 0
  })
}

function signedDir(n: number): Direction {
  return n > 0 ? 'up' : n < 0 ? 'down' : 'flat'
}

function PerfSort({ k, label, hint, sort, onSort, className, icon }: { k: PerfKey; label: string; hint?: string; sort: { k: PerfKey; dir: 1 | -1 }; onSort: (k: PerfKey) => void; className?: string; icon?: boolean }) {
  const active = sort.k === k
  const Icon = !active ? ArrowUpDown : sort.dir === 1 ? ArrowUp : ArrowDown
  return (
    <button type="button" title={hint} onClick={() => onSort(k)} className={cx('group eyebrow inline-flex cursor-pointer items-center whitespace-nowrap hover:text-gray-900', className, active && '!text-gray-900')}>
      <span>{label}</span>
      {icon && <Icon className="ml-1 size-3 flex-none" aria-hidden />}
    </button>
  )
}

/** Location types only. Each heading sorts the rows, and the window changes the four figures. */
function PerformanceSection({ st, set }: P) {
  const [sort, setSort] = useState<{ k: PerfKey; dir: 1 | -1 }>({ k: 'revenue', dir: 1 })
  const [period, setPeriod] = useState('')
  const [openSeg, setOpenSeg] = useState<Segment | null>(null)

  const nights = periodNights(period)
  const rows = segmentRows(estateHotels.filter((h) => inPortfolio(h, st.portfolio)))
  const onSort = (k: PerfKey) => setSort((s) => (s.k === k ? { k, dir: (s.dir * -1) as 1 | -1 } : { k, dir: k === 'segment' ? 1 : -1 }))
  const fcst = st.baseline === 'fcst'
  const shownSeg = rows
    .map((row) => ({ row, m: windowOf(row, period, nights, fcst ? 'fcst' : 'ly') }))
  balanceMix(shownSeg)
  shownSeg.sort((a, b) => {
      const pick = (item: { row: SegmentRow; m: ReturnType<typeof windowOf> }) => (sort.k === 'segment' ? item.row.segment : sort.k === 'revenue' ? item.m.revPct : sort.k === 'occ' ? item.m.occGap : sort.k === 'flex' ? item.m.flex : item.m.pace)
      const x = pick(a), y = pick(b)
      return (x < y ? -1 : x > y ? 1 : a.row.segment.localeCompare(b.row.segment)) * sort.dir
    })

  const explore = () => set({ screen: 'workspace', wsMode: 'explore', wsScope: [], wsPicked: [], reviseOf: null, wsReturn: null, wsFilter: { ...st.wsFilter, view: null, q: '', stats: [], tiers: [], countries: [], regions: [], cities: [], segments: [] } })
  const buildSegment = (segment: Segment, names: string[]) => set({ screen: 'workspace', wsMode: 'explore', wsScope: [], wsGroup: names, wsPicked: names, reviseOf: null, wsReturn: null, wsFilter: { ...st.wsFilter, view: null, q: '', stats: [], tiers: [], countries: [], regions: [], cities: [], segments: [segment] }, ...(st.journey === 1 && st.jstep < 2 ? { jstep: 2 } : {}) })
  const viewSegment = (segment: Segment) => set({ screen: 'workspace', wsMode: 'explore', wsScope: [], wsGroup: [], wsPicked: [], reviseOf: null, wsReturn: null, wsFilter: { ...st.wsFilter, view: null, q: '', stats: [], tiers: [], countries: [], regions: [], cities: [], segments: [segment] }, ...(st.journey === 1 && st.jstep < 2 ? { jstep: 2 } : {}) })

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-[19px] font-semibold tracking-tight text-gray-900">Performance</h2>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <span className="eyebrow whitespace-nowrap">Compare with</span>
          <BaselineControl value={st.baseline} onChange={(baseline) => set({ baseline })} />
          <span className="eyebrow ml-4 whitespace-nowrap">Planning period</span>
          <div className="w-64"><PeriodPicker value={period} onChange={setPeriod} /></div>
          <button onClick={explore} className="flex h-9 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-brand-700 hover:bg-brand-50">View all in Workspace <ArrowRight className="size-4" /></button>
        </div>
      </div>

      <Card className="overflow-x-auto p-5">
          <div className={segCols}>
            <div className="col-span-full grid grid-cols-subgrid items-center border-b border-gray-200 pb-2">
              <PerfSort k="segment" label="Location type" sort={sort} onSort={onSort} />
              <PerfSort k="revenue" label={fcst ? 'Revenue vs Forecast' : 'Revenue vs LY'} icon sort={sort} onSort={onSort} className="justify-self-end" />
              <PerfSort k="occ" label={fcst ? 'Occupancy vs forecast' : 'Occupancy vs LY'} hint="On the books" icon sort={sort} onSort={onSort} className="justify-self-end" />
              <PerfSort k="flex" label={fcst ? 'Flex Rate vs forecast' : 'Flex Rate vs LY'} icon sort={sort} onSort={onSort} className="justify-self-end" />
              <PerfSort k="pace" label={fcst ? 'Net Pace vs forecast' : 'Net Pace vs LY'} icon sort={sort} onSort={onSort} className="justify-self-end" />
              <span className="flex items-center justify-end justify-self-end gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="eyebrow">Pricing health</span>
                  <HealthTip>
                    <button type="button" aria-label="About pricing health" className="flex cursor-help items-center rounded-full text-gray-400 hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
                      <Info className="size-3.5" strokeWidth={2} />
                    </button>
                  </HealthTip>
                </span>
                <HealthKey />
              </span>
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
              const primary = conflicts.reduce<(typeof conflicts)[number] | null>((best, group) => (!best || group.siteNights > best.siteNights ? group : best), null)
              const rest = parts.filter((group) => group !== primary)
              const consistentNights = rest.filter((group) => group.id !== 'issue').reduce((sum, group) => sum + group.siteNights, 0)
              const also = [
                ...rest.filter((group) => group.id === 'issue').map((group) => `${nightsFmt(group.siteNights)} site nights are not a pricing issue${group.hotels ? ` (${group.hotels} ${group.hotels === 1 ? 'hotel' : 'hotels'})` : ''}`),
                consistentNights > 0 ? `${nightsFmt(consistentNights)} consistent with the segment` : '',
              ].filter(Boolean).join(' · ')
              const buildCount = primary ? (primary.hotels ?? primary.build.length) || hotels.length : 0
              const buildNames = primary && primary.build.length > 0 ? primary.build : hotels.map((h) => h.name)
              return (
                <Fragment key={segment}>
                  <button type="button" aria-expanded={openRow} onClick={() => setOpenSeg(openRow ? null : segment)} className="col-span-full grid cursor-pointer grid-cols-subgrid items-center border-b border-gray-100 py-2.5 text-left text-sm hover:bg-gray-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-gray-900">{segment}</span>
                      <span className="block truncate text-[11px] text-gray-500">{hotels.length} {hotels.length === 1 ? 'hotel' : 'hotels'}</span>
                    </span>
                    <LineFigure primary={moneyGap(m.revK)} secondary={fmtPct(m.revPct)} direction={signedDir(m.revPct)} label={m.revPct > 0 ? 'Ahead' : m.revPct < 0 ? 'Behind' : 'On track'} />
                    <LineFigure primary={`${m.otb}%`} secondary={fmtPts(m.occGap)} direction={signedDir(m.occGap)} label={m.occGap > 0 ? 'Ahead' : m.occGap < 0 ? 'Behind' : 'On track'} />
                    <LineFigure primary={fmtPct(m.flex)} direction={signedDir(m.flex)} label={m.flex > 0 ? 'Up' : m.flex < 0 ? 'Down' : 'Flat'} />
                    <LineFigure primary={fmtPts(m.pace)} direction={signedDir(m.pace)} label={m.pace > 0 ? 'Gaining' : m.pace < 0 ? 'Falling' : 'Steady'} />
                    <PricingHealth mw={m.health.mw} we={m.health.we} />
                    <ChevronRight className={cx('size-4 justify-self-end text-gray-400 transition-transform', openRow && 'rotate-90')} />
                  </button>
                  {openRow && (
                    <div className="col-span-full mb-2 rounded-lg bg-gray-50 px-3 py-3">
                      {primary && (
                        <div>
                          <div className={cx(patternCols, 'border-b border-gray-200 pb-1.5')}>
                            <span className="eyebrow">Contradiction</span>
                            <span className="eyebrow text-right">Site nights</span>
                            <span className="eyebrow text-right">Hotels</span>
                            <span className="eyebrow">Action</span>
                          </div>
                          <div className={cx(patternCols, 'border-b border-gray-200/80 py-2.5 text-sm last:border-b-0')}>
                            <span className="min-w-0">
                              <span className="font-medium text-gray-900">{primary.label}</span>
                              <span className="mt-0.5 block text-xs text-gray-500">{primary.detail}</span>
                            </span>
                            <span className="text-right font-medium text-gray-900 tabular">{nightsFmt(primary.siteNights)}</span>
                            <span className="text-right text-gray-700 tabular">{primary.hotels ?? '—'}</span>
                            <button type="button" onClick={() => buildSegment(segment, buildNames)} className="cursor-pointer text-left text-[13px] font-medium text-brand-700 hover:underline">Build a change for {buildCount} {buildCount === 1 ? 'hotel' : 'hotels'}</button>
                          </div>
                        </div>
                      )}
                      <p className={cx('text-xs text-gray-500', conflicts.length > 0 && 'mt-2.5')}>
                        {also && <>Also: {also}{' · '}</>}
                        <button type="button" onClick={() => viewSegment(segment)} className="cursor-pointer font-medium text-brand-700 hover:underline">View the {segment} segment in Workspace</button>
                      </p>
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
