import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpDown, Bookmark, Check, CircleCheck, ChevronDown, ChevronRight, Info, Plus, Save, Search, Send, TriangleAlert, X } from 'lucide-react'
import { codeInfo, codeOrder, codeTone, strategyLabel, type WsFilter, type WsView, type AppState, type Code, type SetState } from '../data'
import { makeIntent, objectives, objKeys, targetText, windows, type ObjKey, approvalNeed, buildChange, clFor, directionFor, estateHotels, hotelByName, scopeOf, scopeLevels, countries, areaEvents, cityOf, roomTypes, rateTypes, channels, roomRows, rateRows, rateFor, teams, hash, type EstateHotel, inPortfolio, portfolioOf, projected, recommendedFor, routeSubmitted, scenariosFor, tierOf, who, workspaceScenarios, type LogicChange, type Scenario } from '../flow'
import { Badge, Button, Card, Sub, cx, inputCls } from '../components/ui'
import { HeatMap, perfBg, perfIndex } from '../components/charts'
import OccupancyCurve, { occCurveFor } from '../components/OccupancyCurve'
import { CodeChip, StrategyTag } from './Estate'
import { HotelSelection } from './HotelChooser'
import { InsightsBlock, tones } from '../components/Insights'
import { checksFor, discountLabel, mixOf, moveRange, resultFor, riskFor, summarise, targetOf, tierRow, type Discount, type Inputs, type HotelResult, type Moves, type Risk } from '../buildModel'
import { hotelsPricedAboveDemand, segmentOf, segmentInfo, segments as allSegments, tradingFor, fmtPct, fmtPts, fmtRev, type Lens } from '../insights'
import PeriodPicker from '../components/PeriodPicker'
import { periodIsWeekly, periodLabel, periodRange, periodSeed, periodSlots } from '../period'

type P = { st: AppState; set: SetState }


export default function Workspace({ st, set }: P) {
  const h = hotelByName(st.wsHotel)
  const revising = st.reviseOf ? st.lchanges.find((c) => c.id === st.reviseOf) : undefined
  const scen = revising ? scenariosFor(revising.from, revising.delta >= 0 ? 'up' : 'down', h.arr) : workspaceScenarios(h.name)
  // Remembers where the user came from so one Back button works however they arrived.
  const trail = useRef<AppState['wsMode'][]>([])
  const back = () => {
    const prev = trail.current.pop()
    // Opened from another screen (e.g. Adjust on a Decision)? Go back to exactly where we were.
    if (!prev && st.wsReturn) return set({ ...st.wsReturn, wsReturn: null, reviseOf: null, wsMode: 'explore' })
    set({ wsMode: prev ?? 'explore' })
  }
  const go = (m: AppState['wsMode']) => {
    if (m !== st.wsMode) trail.current.push(st.wsMode)
    set({ wsMode: m })
  }

  return (
    <div className="flex flex-col gap-5">
      {(st.wsMode !== 'explore' || st.wsReturn) && (
        <button onClick={back} className="flex w-fit cursor-pointer items-center gap-1.5 text-[13px] font-medium text-brand-700 hover:underline"><ArrowLeft className="size-4" />Back</button>
      )}
      {revising && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand-200 bg-brand-50/60 px-5 py-3 text-[13px] text-brand-900">
          Adjusting the pending change for <b className="font-semibold">{revising.hotel}</b>: {revising.from} → {revising.to}, {revising.delta > 0 ? '+' : '−'}{Math.abs(revising.delta)}%. Your option is submitted as version {(revising.version ?? 1) + 1}.
          <button onClick={() => set({ reviseOf: null, screen: 'approvals', selL: revising.id })} className="ml-auto cursor-pointer font-medium underline">Cancel</button>
        </div>
      )}
      {st.wsMode === 'explore' && <Explore st={st} set={set} />}
      {st.wsMode === 'rates' && <RateBuilder key={`${st.wsFrom ?? ''}:${st.wsOption}:${st.wsStance}:${st.wsGroup.join('\n')}`} st={st} set={set} revising={revising} scen={scen} />}
      {st.wsMode === 'compare' && <Compare st={st} set={set} scen={scen} onBuild={(stance) => { trail.current.push('compare'); set({ wsMode: 'rates', wsGroup: [st.wsHotel], wsPicked: [st.wsHotel], wsFrom: 'compare', wsStance: stance, ...(st.journey === 1 && st.jstep < 2 ? { jstep: 2 } : {}) }) }} />}
      {st.wsMode === 'build' && <Build st={st} set={set} scen={scen} revising={revising} />}
    </div>
  )
}

/* --------------------------------- Explore --------------------------------- */

const statusOf = (gap: number) => (gap < -1 ? 'Behind plan' : gap > 1 ? 'Ahead of plan' : 'On plan')

const inPath = (h: EstateHotel, path: string[]) => path.every((v, i) => scopeOf(h)[i] === v)
const countryOf = (h: EstateHotel) => h.country ?? 'United Kingdom'
/** Country is the first facet. Older saved views only list regions, so their countries are worked out from those. */
const countriesOf = (f: WsFilter) => f.countries?.length ? f.countries : [...new Set(estateHotels.filter((h) => f.regions.includes(h.region)).map(countryOf))]
const facetMatch = (h: EstateHotel, f: WsFilter) => (!f.segments?.length || f.segments.includes(segmentOf(h))) && (!f.regions.length || f.regions.includes(h.region)) && (!f.cities.length || f.cities.includes(cityOf(h))) && (!f.tiers.length || f.tiers.includes(tierOf(h))) && (!f.stats.length || f.stats.includes(statusOf(h.gap)))
const isFiltering = (f: WsFilter) => !!f.q || (f.segments?.length ?? 0) > 0 || (f.countries?.length ?? 0) > 0 || f.tiers.length > 0 || f.stats.length > 0 || f.regions.length > 0 || f.cities.length > 0

/** The hotels the right-hand pane is summarising: the drill-down scope, narrowed by any filters. */
function paneOf(st: AppState): EstateHotel[] {
  const inScope = estateHotels.filter((h) => inPortfolio(h, st.portfolio) && inPath(h, st.wsScope))
  return isFiltering(st.wsFilter) ? inScope.filter((h) => facetMatch(h, st.wsFilter)) : inScope
}

/**
 * What "Build a change" would start with right now, and how to say it.
 * Ticked hotels win, then an open hotel, then the area being viewed. Otherwise nothing: the builder has its own picker.
 */
function buildTarget(st: AppState): { hotels: string[]; label: string } {
  const pool = estateHotels.filter((h) => inPortfolio(h, st.portfolio))
  const picked = pool.filter((h) => st.wsPicked.includes(h.name)).map((h) => h.name)
  if (picked.length === 1) return { hotels: picked, label: `Build a change for ${picked[0]}` }
  if (picked.length > 1) return { hotels: picked, label: `Build a change for ${picked.length} hotels` }
  const level = st.wsScope.length
  if (level === 4) return { hotels: [st.wsHotel], label: `Build a change for ${st.wsHotel}` }
  const area = level > 0 ? st.wsScope[level - 1] : st.wsFilter.cities.length === 1 ? st.wsFilter.cities[0] : null
  const inArea = area ? paneOf(st) : []
  if (area && inArea.length > 0) return { hotels: inArea.map((h) => h.name), label: `Build a change for ${area} (${inArea.length} ${inArea.length === 1 ? 'hotel' : 'hotels'})` }
  return { hotels: [], label: 'Build a change' }
}

/** The page-level actions for Workspace, shown on the title row. */
export function WorkspaceActions({ st, set }: P) {
  const target = buildTarget(st)
  // Compare needs one hotel to model: the first ticked, else the open one, else the hotel furthest behind plan in view.
  const worst = (hs: EstateHotel[]) => [...hs].sort((a, b) => a.gap - b.gap)[0]?.name
  const cmpHotel = (target.hotels.length ? worst(target.hotels.map(hotelByName)) : worst(paneOf(st))) ?? st.wsHotel
  const compare = () => set({ wsHotel: cmpHotel, wsMode: 'compare', wsReturn: null })
  const build = () => set({ wsGroup: target.hotels, wsMode: 'rates', wsFrom: null, wsReturn: null, ...(st.journey === 1 && st.jstep < 2 ? { jstep: 2 } : {}) })
  return (
    <div className="flex flex-none items-center gap-2">
      <Button variant="outline" onClick={compare}>Compare scenarios</Button>
      <Button onClick={build} title={target.label} iconRight={<ArrowRight />} className="max-w-[min(26rem,40vw)]"><span className="truncate">{target.label}</span></Button>
    </div>
  )
}

function Check2({ on, onChange, label, count, hint }: { on: boolean; onChange: () => void; label: string; count?: number; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2 py-1 text-[13px] text-gray-700" title={hint}>
      <input type="checkbox" checked={on} onChange={onChange} className="mt-0.5 size-4 flex-none cursor-pointer rounded border-gray-300 accent-[var(--color-brand-600)]" />
      <span className="flex-1">{label}{hint && <span className="mt-0.5 block text-[11px] leading-snug text-gray-500">{hint}</span>}</span>
      {count != null && <span className="text-xs text-gray-400 tabular">{count}</span>}
    </label>
  )
}

function toggle<T>(set: Set<T>, v: T) {
  const n = new Set(set)
  n.has(v) ? n.delete(v) : n.add(v)
  return n
}

function defaultViews(st: AppState): WsView[] {
  const regions = portfolioOf(teams[st.team].portfolio).regions
  const countries = [...new Set(estateHotels.filter((h) => regions.includes(h.region)).map(countryOf))]
  const base = { period: 'Feb 2027', q: '', stats: [] as string[], tiers: [] as string[], countries, regions, cities: [] as string[] }
  return [
    { id: 'my', name: 'My portfolio', filter: base },
    { id: 'below', name: 'Behind plan in my portfolio', filter: { ...base, stats: ['Behind plan'] } },
  ]
}

function ViewsBar({ st, set, views, me, chips, onClear }: P & { views: WsView[]; me: string; chips: { label: string; remove: () => void }[]; onClear: () => void }) {
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const apply = (id: string) => {
    const v = views.find((x) => x.id === id)
    if (v) set({ wsFilter: { ...v.filter, view: v.id }, wsViews: { ...st.wsViews, [me]: views } })
  }
  const save = () => {
    const id = `v-${Date.now()}`
    const { view: _view, ...filter } = st.wsFilter
    set({ wsViews: { ...st.wsViews, [me]: [...views, { id, name: name.trim(), filter }] }, wsFilter: { ...st.wsFilter, view: id } })
    setSaving(false)
    setName('')
  }
  return (
    <div className="flex flex-col gap-2.5">
      <div className="eyebrow">Saved view</div>
      <div className="flex items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <Bookmark className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-gray-400" />
          <select aria-label="Saved view" value={st.wsFilter.view ?? ''} onChange={(e) => (e.target.value ? apply(e.target.value) : onClear())} className="h-9 w-full cursor-pointer appearance-none rounded-lg border border-gray-200 bg-surface pr-8 pl-8 text-[13px] font-medium text-gray-900">
            <option value="">{chips.length ? 'Custom filters' : 'No view applied'}</option>
            {views.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute top-2.5 right-2.5 size-4 text-gray-400" />
        </label>
        <Button size="sm" variant="outline" disabled={!chips.length || !!st.wsFilter.view} onClick={() => setSaving(true)}>Save view</Button>
      </div>
      {saving && (
        <div className="flex items-center gap-2">
          <input autoFocus aria-label="View name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && name.trim() && save()} placeholder="Name this view" className="h-9 min-w-0 flex-1 rounded-lg border border-gray-200 px-2.5 text-[13px] outline-none focus:border-brand-400" />
          <Button size="sm" disabled={!name.trim()} onClick={save}>Save</Button>
          <Button size="sm" variant="ghost" onClick={() => setSaving(false)}>Cancel</Button>
        </div>
      )}
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((c) => (
            <span key={c.label} className="inline-flex h-6 items-center gap-1 rounded-full bg-brand-50 pr-1 pl-2.5 text-xs font-medium text-brand-700">{c.label}<button aria-label={`Remove ${c.label}`} onClick={c.remove} className="flex size-4 cursor-pointer items-center justify-center rounded-full hover:bg-brand-100"><X className="size-3" /></button></span>
          ))}
          <button onClick={onClear} className="cursor-pointer text-xs font-medium text-gray-500 hover:text-gray-900">Clear all</button>
        </div>
      )}
    </div>
  )
}

function Explore({ st, set }: P) {
  const pool = estateHotels.filter((h) => inPortfolio(h, st.portfolio))
  const f = st.wsFilter
  const upd = (p: Partial<WsFilter>) => set({ wsFilter: { ...f, view: null, ...p } })
  const period = f.period, q = f.q
  const tiers = new Set(f.tiers), stats = new Set(f.stats)
  const countrySel = new Set(countriesOf(f)), regions = new Set(f.regions), cities = new Set(f.cities)
  const setPeriod = (v: string) => upd({ period: v })
  const setQ = (v: string) => upd({ q: v })
  const setTiers = (v: Set<string>) => upd({ tiers: [...v] })
  const setStats = (v: Set<string>) => upd({ stats: [...v] })
  // Each facet unlocks the next: country, then region, then city. Changing an earlier one drops choices that no longer fit.
  const regionOptions = [...new Set(pool.filter((h) => countrySel.has(countryOf(h))).map((h) => h.region))]
  const cityOptions = [...new Set(pool.filter((h) => regions.has(h.region)).map(cityOf))].sort()
  const setCountries = (v: Set<string>) => {
    const keep = f.regions.filter((r) => pool.some((h) => v.has(countryOf(h)) && h.region === r))
    upd({ countries: [...v], regions: keep, cities: f.cities.filter((c) => pool.some((h) => keep.includes(h.region) && cityOf(h) === c)) })
  }
  const setRegions = (v: Set<string>) => upd({ regions: [...v], cities: f.cities.filter((c) => !v.size || pool.some((h) => v.has(h.region) && cityOf(h) === c)) })
  const setCities = (v: Set<string>) => upd({ cities: [...v] })
  const setSegments = (v: string[]) => upd({ segments: v })
  // Ticked hotels live in app state so the Build a change button on the title row can name them.
  const picked = new Set(st.wsPicked)
  const setPicked = (v: Set<string>) => set({ wsPicked: [...v] })
  const openBuild = (names: string[], ruleId: string) => set({ wsGroup: names, wsPicked: names, wsMode: 'rates', wsFrom: null, wsReturn: null, ...(st.journey === 1 && st.jstep < 2 && ruleId === 'IR2' ? { jstep: 2 } : {}) })
  const [sortBy, setSortBy] = useState<'gap' | 'name'>('gap')

  const filtering = isFiltering(f)
  const scope = st.wsScope
  const level = scope.length
  const listPath = level === 4 ? scope.slice(0, 3) : scope
  const scoped = pool.filter((h) => inPath(h, listPath))
  // The facets also narrow what the viewing pane summarises.
  const paneHotels = paneOf(st)
  const drill = (path: string[], hotel?: string) => set({ wsPicked: [], wsScope: path, reviseOf: null, ...(hotel ? { wsHotel: hotel } : {}) })
  const groups = level < 3 && !filtering && !picked.size ? [...new Set([...(level === 0 ? countries : []), ...scoped.map((h) => scopeOf(h)[level])])].map((name) => { const hs = scoped.filter((h) => scopeOf(h)[level] === name); return { name, hs, gap: hs.reduce((a, h) => a + h.gap, 0) / hs.length } }).sort((a, b) => a.gap - b.gap) : null
  const list = scoped
    .filter((h) => (!q || [h.name, cityOf(h), h.region].some((v) => v.toLowerCase().includes(q.toLowerCase()))) && (!f.segments?.length || f.segments.includes(segmentOf(h))) && (!f.countries?.length || countrySel.has(countryOf(h))) && (!regions.size || regions.has(h.region)) && (!cities.size || cities.has(cityOf(h))) && (!tiers.size || tiers.has(tierOf(h))) && (!stats.size || stats.has(statusOf(h.gap))))
    .sort((a, b) => (sortBy === 'gap' ? a.gap - b.gap : a.name.localeCompare(b.name)))
  const min = Math.min(...pool.map((h) => h.gap)), max = Math.max(...pool.map((h) => h.gap))
  const chosen = pool.filter((h) => picked.has(h.name))
  const allShown = list.length > 0 && list.every((h) => picked.has(h.name))
  const clear = () => upd({ q: '', tiers: [], stats: [], segments: [], countries: [], regions: [], cities: [] })
  /** Back to the starting point: no filters, no ticked hotels, whole estate. */
  const reset = () => set({ wsFilter: { ...f, view: null, q: '', tiers: [], stats: [], segments: [], countries: [], regions: [], cities: [] }, wsScope: [], wsPicked: [], reviseOf: null })
  // The filter list scrolls; show a cue whenever there is more below the fold.
  const filtersRef = useRef<HTMLDivElement>(null)
  const [moreBelow, setMoreBelow] = useState(true)
  const checkFilters = () => { const el = filtersRef.current; if (el) setMoreBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 8) }
  useEffect(checkFilters)
  const me = who(st).name
  const views = st.wsViews[me] ?? defaultViews(st)


  return (
    <div className="flex flex-col gap-5">
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
      <Card className="flex flex-col overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-gray-200 p-4">
          <ViewsBar st={st} set={set} views={views} me={me} chips={[
            ...[...(f.countries?.length ? countrySel : [])].map((v) => ({ label: v, remove: () => setCountries(toggle(countrySel, v)) })),
            ...(f.segments ?? []).map((v) => ({ label: v, remove: () => setSegments((f.segments ?? []).filter((x) => x !== v)) })),
            ...[...regions].map((v) => ({ label: v, remove: () => setRegions(toggle(regions, v)) })),
            ...[...cities].map((v) => ({ label: v, remove: () => setCities(toggle(cities, v)) })),
            ...[...stats].map((v) => ({ label: v, remove: () => setStats(toggle(stats, v)) })),
            ...[...tiers].map((v) => ({ label: v, remove: () => setTiers(toggle(tiers, v)) })),
          ]} onClear={clear} />
          <div>
          <div className="eyebrow mb-1.5">Search</div>
          <label className="flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-surface px-2.5 text-gray-400 focus-within:border-brand-400">
            <Search className="size-4 flex-none" />
            <input aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search any hotel, city or region" className="min-w-0 flex-1 bg-transparent text-[13px] text-gray-900 outline-none placeholder:text-gray-400" />
            {q && <button aria-label="Clear search" onClick={() => setQ('')} className="cursor-pointer text-gray-400 hover:text-gray-700"><X className="size-4" /></button>}
          </label>
          </div>
        </div>
        <div className="relative border-b border-gray-200">
        <div ref={filtersRef} onScroll={checkFilters} className="scroll-visible flex max-h-[42vh] flex-col gap-4 overflow-y-scroll p-4">
          <div>
            <div className="eyebrow mb-1.5">Planning period</div>
            <PeriodPicker value={period} onChange={setPeriod} />
          </div>
          <div>
            <div className="eyebrow mb-1.5">Country</div>
            <span className="relative block">
              <select aria-label="Country" value={[...countrySel][0] ?? ''} onChange={(e) => setCountries(new Set(e.target.value ? [e.target.value] : []))} className="h-9 w-full cursor-pointer appearance-none rounded-lg border border-gray-200 bg-surface px-2.5 pr-9 text-[13px] font-medium text-gray-900">
                <option value="">All countries</option>
                {[...new Set(pool.map(countryOf))].map((c) => <option key={c} value={c}>{c} ({pool.filter((h) => countryOf(h) === c).length})</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-gray-400" />
            </span>
          </div>
          <details className="group" open>
            <summary className="eyebrow flex cursor-pointer list-none items-center justify-between">Location Type<ChevronDown className="size-3.5 transition-transform group-open:rotate-180" /></summary>
            <div className="mt-1.5">{allSegments.map((s) => <Check2 key={s} label={s} on={(f.segments ?? []).includes(s)} onChange={() => setSegments((f.segments ?? []).includes(s) ? (f.segments ?? []).filter((x) => x !== s) : [...(f.segments ?? []), s])} count={pool.filter((h) => segmentOf(h) === s).length} />)}</div>
          </details>
          <details className="group" open={regionOptions.length > 0}>
            <summary className={cx('eyebrow flex list-none items-center justify-between', regionOptions.length ? 'cursor-pointer' : 'pointer-events-none opacity-50')}>Region<ChevronDown className="size-3.5 transition-transform group-open:rotate-180" /></summary>
            <div className="mt-1.5">{regionOptions.map((r) => <Check2 key={r} label={r} on={regions.has(r)} onChange={() => setRegions(toggle(regions, r))} count={pool.filter((h) => h.region === r).length} />)}</div>
          </details>
          <details className="group" open={cityOptions.length > 0 && cityOptions.length <= 40}>
            <summary className={cx('eyebrow flex list-none items-center justify-between', cityOptions.length ? 'cursor-pointer' : 'pointer-events-none opacity-50')}>City<ChevronDown className="size-3.5 transition-transform group-open:rotate-180" /></summary>
            <div className="mt-1.5 grid max-h-40 grid-cols-2 gap-x-3 overflow-y-auto">{cityOptions.map((c) => <Check2 key={c} label={c} on={cities.has(c)} onChange={() => setCities(toggle(cities, c))} />)}</div>
          </details>
          <details className="group" open>
            <summary className="eyebrow flex cursor-pointer list-none items-center justify-between">Performance vs plan<ChevronDown className="size-3.5 transition-transform group-open:rotate-180" /></summary>
            <div className="mt-1.5">{['Behind plan', 'On plan', 'Ahead of plan'].map((s) => <Check2 key={s} label={s} on={stats.has(s)} onChange={() => setStats(toggle(stats, s))} count={pool.filter((h) => statusOf(h.gap) === s).length} />)}</div>
          </details>
          <details className="group">
            <summary className="eyebrow flex cursor-pointer list-none items-center justify-between">Current strategy<ChevronDown className="size-3.5 transition-transform group-open:rotate-180" /></summary>
            <div className="mt-1.5 grid grid-cols-2 gap-x-3">{(['V', 'VR', 'RV'] as Code[]).map((c) => <Check2 key={c} label={strategyLabel(c)} on={tiers.has(c)} onChange={() => setTiers(toggle(tiers, c))} count={pool.filter((h) => tierOf(h) === c).length} />)}</div>
          </details>
        </div>
        {moreBelow && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-10 items-end justify-center bg-gradient-to-t from-surface via-surface/90 to-transparent pb-1.5">
            <span className="flex items-center gap-1 rounded-full border border-gray-200 bg-surface px-2.5 py-0.5 text-[11px] font-medium text-gray-600 shadow-sm"><ChevronDown className="size-3" />Scroll for more filters</span>
          </div>
        )}
        </div>

        {level > 0 && <nav aria-label="Scope" className="flex flex-wrap items-center gap-x-1 gap-y-0.5 border-b border-gray-100 px-4 py-2 text-[13px]">
          {['Whole estate', ...scope].map((seg, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5 text-gray-300" />}
              <button onClick={() => drill(scope.slice(0, i))} disabled={i === level} className={cx('rounded px-1 py-0.5', i === level ? 'cursor-default font-semibold text-gray-900' : 'cursor-pointer font-medium text-brand-700 hover:bg-brand-50')}>{seg}</button>
            </span>
          ))}
        </nav>}
        <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-2 text-xs text-gray-500">
          <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={allShown} onChange={() => setPicked(allShown ? new Set([...picked].filter((n) => !list.some((h) => h.name === n))) : new Set([...picked, ...list.map((h) => h.name)]))} className="size-4 cursor-pointer rounded border-gray-300 accent-[var(--color-brand-600)]" />Select all {list.length}{filtering && <span className="text-gray-400">of {scoped.length}</span>}</label>
          <span className="flex items-center gap-2">
            {(filtering || level > 0 || picked.size > 0) && <button onClick={reset} className="cursor-pointer font-medium text-brand-700 hover:underline">Reset</button>}
            <button onClick={() => setSortBy(sortBy === 'gap' ? 'name' : 'gap')} className="flex cursor-pointer items-center gap-1 hover:text-gray-900"><ArrowUpDown className="size-3" />{sortBy === 'gap' ? 'vs plan' : 'A–Z'}</button>
          </span>
        </div>
        <div className="max-h-[420px] min-h-[200px] divide-y divide-gray-100 overflow-y-auto">
          {(groups ? groups.length === 0 : list.length === 0) && <div className="px-4 py-8 text-center text-sm text-gray-500">{scoped.length === 0 ? 'No hotels in this view yet.' : 'No hotels match these filters.'}</div>}
          {groups?.map((g) => (
            <button key={g.name} onClick={() => drill([...scope, g.name])} className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-left text-sm hover:bg-gray-50">
              <span className="min-w-0 flex-1"><span className="block truncate font-medium text-gray-900">{g.name}</span><span className="block text-[11px] text-gray-500">{g.hs.length} {g.hs.length === 1 ? 'hotel' : 'hotels'}</span></span>
              {g.hs.length ? <span className={cx('font-semibold tabular', g.gap < 0 ? 'text-red-600' : 'text-positive')}>{g.gap >= 0 ? '+' : '−'}{Math.abs(g.gap).toFixed(1)}%</span> : <span className="text-gray-400">–</span>}
              <ChevronRight className="size-4 text-gray-400" />
            </button>
          ))}
          {!groups && list.map((x) => {
            const focus = picked.size < 2 && level === 4 && x.name === st.wsHotel
            return (
              <div key={x.name} className={cx('flex items-center gap-2.5 px-4 py-2 text-sm', focus && 'bg-brand-50/70 shadow-[inset_3px_0_0_var(--color-brand-600)]')}>
                <input aria-label={`Select ${x.name}`} type="checkbox" checked={picked.has(x.name)} onChange={() => setPicked(toggle(picked, x.name))} className="size-4 flex-none cursor-pointer rounded border-gray-300 accent-[var(--color-brand-600)]" />
                <button onClick={() => drill(scopeOf(x), x.name)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left">
                  <span className={cx('size-2.5 flex-none rounded-full', perfBg[perfIndex(x.gap, min, max)])} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium text-gray-900">{x.name}</span><span className="block truncate text-[11px] text-gray-500">{x.region}</span></span>
                  <span className={cx('font-semibold tabular', x.gap < 0 ? 'text-red-600' : 'text-positive')}>{x.gap >= 0 ? '+' : '−'}{Math.abs(x.gap)}%</span>
                </button>
              </div>
            )
          })}
        </div>
      </Card>

      {chosen.length >= 2 ? <GroupView hotels={chosen} period={period} onClear={() => setPicked(new Set())} set={set} onBuild={openBuild} /> : level < 4 ? <ScopeView hotels={paneHotels} filtered={filtering} viewName={views.find((v) => v.id === f.view)?.name} scope={scope} period={period} drill={drill} set={set} onBuild={openBuild} where={filterWhere(f).filter((part) => part !== (f.segments?.length === 1 && !f.view ? f.segments[0] : ''))} segTitle={f.segments?.length === 1 && !f.view ? f.segments[0] : undefined} /> : <HotelView st={st} set={set} period={period} onBuild={openBuild} />}
    </div>
    </div>
  )
}

/** A short plain-English explanation of why a hotel is off target. */
function whyReasons(h: EstateHotel, required: number): string[] {
  const below = h.gap < -1
  const comp = ['Travelodge', 'Ibis', 'Holiday Inn Express'][hash(h.name) % 3]
  const out: string[] = []
  const trading = Math.max(1, Math.round(Math.abs(required - h.occ)))
  const pace = (below ? -1 : 1) * (4 + (hash(h.name + 'pace') % 8))
  const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n)}%`
  if (h.name === 'Aberdeen City') {
    out.push('Local demand has weakened: the offshore energy conference moved to Stavanger, taking a large block of midweek bookings with it.')
  }
  if (h.premium > 1) out.push(`Our rate is ${Math.abs(h.premium)}% higher than ${comp} and the rest of the comp set, so we are losing bookings on price.`)
  else if (h.premium < -1) out.push(`${comp}'s rate is ${Math.abs(h.premium)}% higher than ours, so there is room to raise rate without losing share.`)
  else out.push(`Our rate is level with ${comp} and the comp set, so price is not the issue.`)
  if (below) out.push(`We are trading ${trading} pts below forecast: ${h.occ}% occupancy against the ${Math.round(required)}% needed to reach plan.`)
  else out.push(`We are trading ${trading} pts ahead of forecast, with occupancy at ${h.occ}%.`)
  out.push(`Booking pace is ${signed(pace)} vs last year${below ? ', so the gap is unlikely to close without a change' : ', so demand is holding up'}.`)
  return out
}

function HotelView({ st, set, period, onBuild }: { st: AppState; set: SetState; period: string; onBuild: (names: string[], ruleId: string) => void }) {
  const h = hotelByName(st.wsHotel)
  const tier = tierOf(h)
  const seed = periodSeed(period)
  const required = Math.min(92, h.occ + Math.abs(Math.min(0, h.gap)))
  const slots = periodSlots(period)
  const rows = slots.map((label, i) => {
    const season = Math.round(Math.sin((i + seed) * 1.3) * 4)
    const otb = Math.max(25, Math.min(96, h.occ - 14 - i * 2 - seed * 2 + season))
    const fc = Math.min(98, otb + 9 + Math.round(i * 1.5))
    const rate = Math.round(h.arr * (1 + season / 100))
    const comp = Math.round(rate / (1 + h.premium / 100))
    return { label, otb, fc, rate, comp, req: Math.round(required - i) }
  })
  const pace = rows.map((r) => r.fc), req = rows.map((r) => r.req)
  const nextGap = Math.round((pace.reduce((a, b) => a + b, 0) - req.reduce((a, b) => a + b, 0)) / rows.length)

  return (
    <Card className="min-w-0 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="eyebrow">{scopeLevels[4]}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <h2 className="text-[22px] font-semibold tracking-tight text-gray-900">{h.name}</h2>
            <Badge variant={h.gap < -1 ? 'destructive' : h.gap > 1 ? 'success' : 'neutral'} dot>{statusOf(h.gap)}</Badge>
          </div>
          <div className="mt-1 flex items-center gap-2 text-sm text-gray-600">{h.region} · {periodLabel(period)} · Current strategy <StrategyTag code={tier} /> · RevPAR vs plan <b className={cx('font-semibold', h.gap < 0 ? 'text-red-600' : 'text-positive')}>{fmtPct(h.gap)}</b></div>
        </div>
      </div>

      <div className="mt-5"><InsightsBlock key={h.name + (st.wsLens ?? '') + (st.wsTab ?? '')} hotels={[h]} set={set} seed={h.name} lens0={st.wsLens} tab0={st.wsTab} onBuild={onBuild} occExtra={<OccupancyCurve d={occCurveFor(h.name + period, h.occ, h.gap, tier)} dates={periodRange(period) || periodLabel(period)} showPast paired />} /></div>

      <div className="mt-7 border-t border-gray-100 pt-7">
        <b className="text-sm font-semibold text-gray-900">Why it is {h.gap < 0 ? 'below' : 'above'} target</b>
        <ul className="mt-3 max-w-3xl space-y-2.5 text-sm leading-relaxed text-gray-700">
          {whyReasons(h, required).map((r) => <li key={r} className="flex gap-2.5"><span className="mt-2 size-1.5 flex-none rounded-full bg-gray-400" />{r}</li>)}
        </ul>
      </div>

      <div className="mt-7 border-t border-gray-100 pt-7">
        <div className="text-sm font-semibold text-gray-900">{periodIsWeekly(period) ? 'Week by week' : 'Month by month'}</div>
        <div className="mt-3 overflow-x-auto">
          <div className="min-w-[600px]">
            <div className="grid grid-cols-[1.1fr_2.6fr_.8fr_.9fr_56px] gap-x-8 border-y border-gray-200 bg-gray-50/80 px-3 py-2 eyebrow"><span>Period</span><span>Occupancy today vs forecast</span><span>Our rate</span><span>Comp median</span><span className="text-right">Gap</span></div>
            {rows.map((n) => (
              <div key={n.label} className="grid grid-cols-[1.1fr_2.6fr_.8fr_.9fr_56px] items-center gap-x-8 border-b border-gray-100 px-3 py-3 text-sm tabular last:border-b-0">
                <span className="font-medium text-gray-900">{n.label}</span>
                <span className="flex items-center gap-3">
                  <span className="relative h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-gray-100">
                    <span className="absolute inset-y-0 left-0 bg-emerald-500" style={{ width: `${n.fc}%` }} />
                    <span className="absolute inset-y-0 left-0 bg-brand-500" style={{ width: `${n.otb}%` }} />
                  </span>
                  <span className="w-24 flex-none whitespace-nowrap"><b className="font-semibold text-brand-700">{n.otb}%</b> <span className="text-gray-400">→</span> <b className="font-semibold text-emerald-700">{n.fc}%</b></span>
                </span>
                <span>£{n.rate}</span>
                <span>£{n.comp}</span>
                <span className={cx('text-right', n.rate > n.comp ? 'text-red-600' : 'text-positive')}>{n.rate > n.comp ? '+' : '−'}£{Math.abs(n.rate - n.comp)}</span>
              </div>
            ))}
          </div>
          <div className="mt-2.5 flex items-center gap-5 px-3 text-xs text-gray-600">
            <span className="flex items-center gap-1.5"><span className="h-2 w-5 rounded-full bg-brand-500" />Today</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-5 rounded-full bg-emerald-500" />Forecast at arrival</span>
          </div>
        </div>
      </div>
      <div className="mt-7 border-t border-gray-100 pt-7">
      <div className="text-sm font-semibold text-gray-900">Room and rate types</div>
      <div className="mt-3 grid grid-cols-1 gap-x-10 gap-y-7 xl:grid-cols-2">
        <div>
          <div className="grid grid-cols-[minmax(0,1.4fr)_70px_70px_70px] gap-3 border-b border-gray-200 pb-2 eyebrow"><span>Room type</span><span className="text-right">Rooms</span><span className="text-right">Occ.</span><span className="text-right">Avg rate</span></div>
          {roomRows(h).map((r) => (
            <div key={r.room} className="grid grid-cols-[minmax(0,1.4fr)_70px_70px_70px] items-center gap-3 border-b border-gray-100 py-2.5 text-sm tabular last:border-b-0">
              <span className="font-medium text-gray-900">{r.room}</span><span className="text-right">{r.share}%</span><span className="text-right">{r.occ}%</span><span className="text-right">£{r.rate}</span>
            </div>
          ))}
        </div>
        <div>
          <div className="grid grid-cols-[minmax(0,1.4fr)_90px_80px] gap-3 border-b border-gray-200 pb-2 eyebrow"><span>Rate type</span><span className="text-right">Room nights</span><span className="text-right">Avg rate</span></div>
          {rateRows(h).map((r) => (
            <div key={r.rate} className="grid grid-cols-[minmax(0,1.4fr)_90px_80px] items-center gap-3 border-b border-gray-100 py-2.5 text-sm tabular last:border-b-0">
              <span className="font-medium text-gray-900">{r.rate}</span><span className="text-right">{r.share}%</span><span className="text-right">£{r.rateAvg}</span>
            </div>
          ))}
        </div>
      </div>
      </div>
    </Card>
  )
}

/** Columns for the list under the headline metrics. They follow whichever metric is open. */
function metricCols(lens: Lens): [string, string, string] {
  if (lens === 'flex') return ['Flex vs last year', 'Discounted', 'Position']
  if (lens === 'pace') return ['Pace vs last year', 'Stalled', 'Position']
  if (lens === 'rev') return ['Revenue vs forecast', 'vs forecast', 'Position']
  if (lens === 'off') return ['Off model', 'Volume · rate', 'Position']
  return ['Occupancy', 'vs last year', 'Position']
}

function metricOf(hs: EstateHotel[], lens: Lens) {
  if (hs.length === 0) return { sort: 99, primary: '–', secondary: '–', tone: 0, badge: null as ReactNode }
  const t = tradingFor(hs)
  if (lens === 'flex') return { sort: t.flexYoY, primary: fmtPct(t.flexYoY), secondary: `${t.disc}%`, tone: t.flexYoY, badge: <Badge variant={tones.flex[t.flexState]}>{t.flexState}</Badge> }
  if (lens === 'pace') return { sort: t.paceYoY, primary: fmtPts(t.paceYoY), secondary: `${t.stall}%`, tone: t.paceYoY, badge: <Badge variant={tones.pace[t.paceState]}>{t.paceState}</Badge> }
  if (lens === 'rev') return { sort: t.revK, primary: fmtRev(t.revK), secondary: fmtPct(t.revPct), tone: t.revPct, badge: <Badge variant={tones.occ[t.revState]}>{t.revState}</Badge> }
  if (lens === 'off') return { sort: t.offPct, primary: `${t.offPct}%`, secondary: `${t.offVolume} · ${t.offRate}`, tone: 0, badge: <Badge variant={t.offPct ? 'info' : 'neutral'}>{t.offPct ? 'Adjusted' : 'On model'}</Badge> }
  return { sort: t.occYoY, primary: `${Math.round(t.fcst)}%`, secondary: fmtPts(t.occYoY), tone: t.occYoY, badge: <Badge variant={tones.occ[t.occState]}>{t.occState}</Badge> }
}

const metricGrid = 'grid-cols-[minmax(0,1.3fr)_7rem_8.25rem_6.25rem]'
const metricGridCount = 'grid-cols-[minmax(0,1.3fr)_3.5rem_7rem_8.25rem_6.25rem]'
const metricTone = (n: number) => (n > 0 ? 'text-positive' : n < 0 ? 'text-red-600' : 'text-gray-600')

function placeOf(hotels: EstateHotel[]) {
  const regions = [...new Set(hotels.map((h) => h.region))]
  const countries = [...new Set(hotels.map(countryOf))]
  if (regions.length <= 3) return regions.join(', ')
  if (countries.length === 1) return `${countries[0]} · ${regions.length} regions`
  return `${countries.join(', ')} · ${regions.length} regions`
}

function filterWhere(f: WsFilter) {
  const parts: string[] = []
  if (f.countries?.length === 1) parts.push(f.countries[0])
  else if (f.countries?.length) parts.push(f.countries.join(', '))
  if (f.regions.length === 1) parts.push(f.regions[0])
  else if (f.regions.length) parts.push(`${f.regions.length} regions`)
  if (f.cities.length === 1) parts.push(f.cities[0])
  else if (f.cities.length) parts.push(`${f.cities.length} cities`)
  if (f.segments?.length === 1) parts.push(f.segments[0])
  else if (f.segments?.length) parts.push(`${f.segments.length} location types`)
  if (f.tiers.length) parts.push(f.tiers.map((c) => strategyLabel(c as Code)).join(', '))
  if (f.q) parts.push(`“${f.q}”`)
  return parts
}

function ScopeView({ hotels, filtered, viewName, scope, period, drill, set, segTitle, onBuild, where }: { set: SetState; segTitle?: string; hotels: EstateHotel[]; filtered: boolean; viewName?: string; scope: string[]; period: string; drill: (path: string[], hotel?: string) => void; onBuild: (names: string[], ruleId: string) => void; where: string[] }) {
  const level = scope.length
  const [tab, setTab] = useState<'table' | 'map'>('table')
  const [lens, setLens] = useState<Lens>('occ')
  const title = filtered ? segTitle ?? viewName ?? 'Filtered view' : scope[level - 1] ?? 'Whole estate'
  const areaTitle = scope[level - 1] ?? 'Whole estate'
  if (hotels.length === 0) {
    return <Card className="p-10 text-center"><div className="eyebrow">{filtered ? 'Filtered View' : scopeLevels[level]}</div><h2 className="mt-0.5 text-lg font-semibold text-gray-900">{title}</h2><p className="mt-1 text-sm text-gray-500">{filtered ? 'No hotels match these filters.' : `0 hotels in this ${['estate', 'country', 'region', 'city'][level]} yet.`}</p></Card>
  }
  const seed = periodSeed(period)
  const avg = (f: (h: EstateHotel) => number) => hotels.reduce((s, h) => s + f(h), 0) / hotels.length
  const gap = avg((h) => h.gap), occ = avg((h) => h.occ)
  const slots = periodSlots(period)
  const required = Math.min(92, occ + Math.abs(Math.min(0, gap)))
  const pace = slots.map((_, i) => Math.round(Math.min(98, occ - 4 + Math.sin((i + seed) * 1.3) * 3 + i * 1.2)))
  const req = slots.map((_, i) => Math.round(required - i))
  // When filtering, skip levels that would only show a single row.
  let rl = level
  while (filtered && rl < 3 && new Set(hotels.map((h) => scopeOf(h)[rl])).size === 1) rl++
  const rows = rl < 3 ? [...new Set([...(rl === 0 && !filtered ? countries : []), ...hotels.map((h) => scopeOf(h)[rl])])].map((name) => ({ name, hs: hotels.filter((h) => scopeOf(h)[rl] === name) })) : hotels.map((h) => ({ name: h.name, hs: [h] }))
  const event = level === 2 ? areaEvents[areaTitle] : undefined
  const cols = rl < 3 ? metricGridCount : metricGrid
  const heads = metricCols(lens)
  const childName = ['Countries', 'Regions', 'Cities', 'Hotels'][rl]

  return (
    <Card className="min-w-0 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="eyebrow">{segTitle ? 'Location type' : filtered ? 'Filtered View' : scopeLevels[level]}</div>
          <h2 className="mt-0.5 text-[22px] font-semibold tracking-tight text-gray-900">{title}</h2>
          <div className="mt-1 text-sm text-gray-600">{[periodLabel(period), `${hotels.length} ${hotels.length === 1 ? 'hotel' : 'hotels'}`, ...where].join(' · ')}</div>
          {segTitle && <div className="mt-0.5 text-xs text-gray-500">{segmentInfo[segTitle as keyof typeof segmentInfo]}</div>}
        </div>
        {event && <span className="max-w-xs text-right text-xs text-gray-500">{event}</span>}
      </div>
      <div className="mt-5"><InsightsBlock key={title + hotels.length} hotels={hotels} set={set} seed={title + period} lens0={lens} onLens={setLens} onBuild={onBuild} occExtra={<OccupancyCurve d={occCurveFor(areaTitle + period, occ, gap)} dates={`${periodRange(period) || periodLabel(period)} · ${title}`} showPast={false} paired />} /></div>
      <div className="mt-7 border-t border-gray-100 pt-7">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="text-sm font-semibold text-gray-900">{childName} <span className="font-normal text-gray-500 tabular">{rows.length}</span></div>
          <div className="flex h-8 w-fit items-center rounded-lg border border-gray-200 bg-surface p-0.5">
            {([['table', 'Table'], ['map', 'Map']] as const).map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} className={cx('flex h-full cursor-pointer items-center rounded-md px-3 text-[13px] font-medium transition-colors', tab === k ? 'bg-brand-50 text-brand-700' : 'text-gray-500 hover:text-gray-900')}>{l}</button>
            ))}
          </div>
        </div>
        {tab === 'map' ? (
          <HeatMap points={hotels.map((h) => ({ id: h.name, lon: h.lon, lat: h.lat, gap: h.gap, onClick: () => drill(rl < 3 ? scopeOf(h).slice(0, rl + 1) : scopeOf(h), rl < 3 ? undefined : h.name), tip: <><div className="font-semibold text-gray-900">{h.name}</div><div className={h.gap < 0 ? 'text-red-600' : 'text-positive'}>{h.gap >= 0 ? '+' : '−'}{Math.abs(h.gap)}% vs plan</div></> }))} />
        ) : (
        <div className="scroll-visible max-h-[300px] overflow-y-auto pr-1">
        <div className={cx('sticky top-0 z-10 grid gap-3 border-b border-gray-200 bg-surface pb-2 eyebrow', cols)}><span>{childName}</span>{rl < 3 && <span className="text-right">Hotels</span>}{heads.map((h) => <span key={h} className="text-right whitespace-nowrap">{h}</span>)}</div>
        {rows.map((r) => ({ ...r, metric: metricOf(r.hs, lens) })).sort((a, b) => a.metric.sort - b.metric.sort).map(({ name, hs, metric }) => (
            <button key={name} onClick={() => (rl < 3 ? drill(scopeOf(hs[0]).slice(0, rl + 1)) : drill(scopeOf(hs[0]), name))} className={cx('grid w-full cursor-pointer items-center gap-3 border-b border-gray-100 py-2.5 text-left text-sm last:border-b-0 hover:bg-gray-50', cols)}>
              <span className="truncate font-medium text-gray-900">{name}</span>
              {rl < 3 && <span className="text-right tabular">{hs.length}</span>}
              <span className={cx('text-right font-semibold tabular', lens === 'occ' ? 'text-gray-900' : metricTone(metric.tone))}>{metric.primary}</span>
              <span className={cx('text-right tabular', lens === 'occ' ? metricTone(metric.tone) : 'text-gray-600')}>{metric.secondary}</span>
              <span className="flex justify-end">{metric.badge ?? <span className="text-gray-400">–</span>}</span>
            </button>
        ))}
        </div>
        )}
      </div>
    </Card>
  )
}

function GroupView({ hotels, period, onClear, set, onBuild }: { hotels: EstateHotel[]; period: string; onClear: () => void; set: SetState; onBuild: (names: string[], ruleId: string) => void }) {
  const avg = (f: (h: EstateHotel) => number) => hotels.reduce((s, h) => s + f(h), 0) / hotels.length
  const gap = avg((h) => h.gap)
  const occ = avg((h) => h.occ)
  const [lens, setLens] = useState<Lens>('occ')
  const heads = metricCols(lens)
  const groupGrid = 'grid-cols-[minmax(0,1.3fr)_4.5rem_7rem_8.25rem_6.25rem]'
  return (
    <Card className="min-w-0 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight text-gray-900">{hotels.length} hotels selected</h2>
          <div className="mt-1 text-sm text-gray-600">{periodLabel(period)} · {placeOf(hotels)}</div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={onClear}>Clear selection</Button>
        </div>
      </div>
      <div className="mt-5"><InsightsBlock key={"group" + hotels.map((h) => h.name).join()} hotels={hotels} set={set} seed={"selection" + period + hotels.length} lens0={lens} onLens={setLens} onBuild={onBuild} occExtra={<OccupancyCurve d={occCurveFor("selection" + period + hotels.length, occ, gap)} dates={`${periodRange(period) || periodLabel(period)} · ${hotels.length} hotels`} showPast={false} paired />} /></div>
      <div className="mt-7 border-t border-gray-100 pt-7">
        <div className="mb-3 text-sm font-semibold text-gray-900">Hotels <span className="font-normal text-gray-500 tabular">{hotels.length}</span></div>
        <div className="scroll-visible max-h-[300px] overflow-y-auto pr-1">
        <div className={cx('sticky top-0 z-10 grid gap-3 border-b border-gray-200 bg-surface pb-2 eyebrow', groupGrid)}><span>Hotel</span><span>Strategy</span>{heads.map((h) => <span key={h} className="text-right whitespace-nowrap">{h}</span>)}</div>
        {[...hotels].sort((a, b) => metricOf([a], lens).sort - metricOf([b], lens).sort).map((h) => {
          const metric = metricOf([h], lens)
          return (
          <button key={h.name} onClick={() => set({ wsHotel: h.name })} className={cx('grid w-full cursor-pointer items-center gap-3 border-b border-gray-100 py-2.5 text-left text-sm last:border-b-0 hover:bg-gray-50', groupGrid)}>
            <span className="min-w-0 truncate"><span className="font-medium text-gray-900">{h.name}</span><span className="text-gray-500">, {h.region}</span></span>
            <span><CodeChip code={tierOf(h)} /></span>
            <span className={cx('text-right font-semibold tabular', lens === 'occ' ? 'text-gray-900' : metricTone(metric.tone))}>{metric.primary}</span>
            <span className={cx('text-right tabular', lens === 'occ' ? metricTone(metric.tone) : 'text-gray-600')}>{metric.secondary}</span>
            <span className="flex justify-end">{metric.badge}</span>
          </button>
          )
        })}
        </div>
      </div>
    </Card>
  )
}

/* --------------------------------- Compare --------------------------------- */

const range = ([a, b]: [number, number], unit: string, pre = '') => `${a >= 0 ? '+' : '−'}${pre}${Math.abs(a)}${unit} to ${b >= 0 ? '+' : '−'}${pre}${Math.abs(b)}${unit}`

/** Maps the Build a change risk slider (−2 firmer to +2 softer) onto the 1–6 range the scenarios already use. */
const riskFromStance = (stance: number) => Math.max(1, Math.min(6, Math.round(3 + stance * 1.5)))
const stanceFromRisk = (risk: number) => Math.max(-2, Math.min(2, (risk - 3) / 1.5))

function Compare({ st, set, scen, onBuild }: P & { scen: Scenario[]; onBuild: (stance: number) => void }) {
  const h = hotelByName(st.wsHotel)
  const t = tradingFor([h])
  const [stance, setStance] = useState(() => stanceFromRisk(st.wsRisk))
  const [saved, setSaved] = useState(false)
  const risk = riskFromStance(stance)
  const rec = recommendedFor(risk)
  const all = scen.flatMap((o) => projected(o, risk, 'profpar'))
  const lo = Math.min(0, ...all), hi = Math.max(...all)
  const pos = (v: number) => ((v - lo) / (hi - lo || 1)) * 100
  const elast = 0.8 + (hash(h.name) % 5) / 10
  const ratePct = -stance * 4
  const occPts = stance * 2.25 * elast
  const pacePts = stance * 1.6 * elast
  const revpar = ((1 + ratePct / 100) * (1 + occPts / Math.max(h.occ, 1)) - 1) * 100
  const fmt = (n: number, u: string) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}${u}`
  const tiles = [
    { l: 'Occupancy', v: fmt(occPts, ' pts'), sub: `${Math.round(h.occ + occPts)}% forecast (now ${h.occ}%)`, good: occPts >= 0 },
    { l: 'Pace vs last year', v: fmt(t.paceYoY + pacePts, ' pts'), sub: `${fmt(pacePts, ' pts')} from today's ${fmt(t.paceYoY, ' pts')}`, good: pacePts >= 0 },
    { l: 'Flex rate vs last year', v: fmt(t.flexYoY + ratePct, '%'), sub: `${fmt(ratePct, '%')} from today's ${fmt(t.flexYoY, '%')}`, good: ratePct >= 0 },
    { l: 'RevPAR', v: fmt(revpar, '%'), sub: `About ${fmt((h.revpar * revpar) / 100, '').replace('+', '+£').replace('−', '−£')} per available room`, good: revpar >= 0 },
  ]
  const move = (next: number) => {
    setStance(next)
    set({ wsStance: next, wsRisk: riskFromStance(next), wsOption: recommendedFor(riskFromStance(next)) })
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <b className="text-sm font-semibold text-gray-900">Strategy setting for {h.name}</b>
            <div className="mt-0.5 text-xs text-gray-500">One setting for risk, occupancy and price. It also chooses which option below is recommended.</div>
          </div>
          <Button variant="outline" icon={saved ? <Check /> : <Save />} onClick={() => setSaved(true)}>{saved ? 'Scenario saved' : 'Save scenario'}</Button>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-gray-500">
          <span>Less risk</span>
          <span className="font-medium text-gray-900">{Math.abs(stance) < 0.05 ? 'Recommended' : stance > 0 ? `More risk · ${stance.toFixed(1)} softer` : `Less risk · ${Math.abs(stance).toFixed(1)} firmer`}</span>
          <span className="text-right">More risk</span>
        </div>
        <input aria-label="How much risk to take versus the recommendation" type="range" min={-2} max={2} step="any" value={stance} onChange={(e) => move(Number(e.target.value))} className="mt-3 w-full accent-[var(--color-brand-600)]" />
        <p className="mt-1.5 text-xs text-gray-500">More risk lowers the rate further to lift occupancy. Less risk holds the price higher and leaves occupancy lower.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {tiles.map((x) => (
            <div key={x.l} className="rounded-xl bg-gray-50 p-4"><Sub>{x.l}</Sub><div className={cx('mt-1 text-[22px] leading-tight font-semibold tracking-tight tabular', Math.abs(stance) < 0.05 ? 'text-gray-900' : x.good ? 'text-positive' : 'text-red-600')}>{x.v}</div><div className="mt-0.5 text-xs text-gray-500">{x.sub}</div></div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {scen.map((o, i) => {
          const on = st.wsOption === i
          const [pl, ph] = projected(o, risk, 'profpar')
          return (
            <button key={o.key} onClick={() => set({ wsOption: i })} className={cx('flex cursor-pointer flex-col gap-4 rounded-xl border bg-surface p-5 text-left transition-all', on ? 'border-brand-400 ring-2 ring-brand-100' : 'border-gray-200 hover:border-gray-300')}>
              <div className="flex items-start justify-between gap-2">
                <div className="text-[15px] font-semibold text-gray-900">{o.label}</div>
                {i === rec ? <Badge variant="brand">Recommended</Badge> : on ? <Check className="size-5 text-brand-600" /> : null}
              </div>
              <div className="flex items-center gap-1.5 text-sm"><CodeChip code={scen[0].to} /><span className="text-gray-400">→</span><CodeChip code={o.to} /><b className="ml-1 font-semibold tabular">{o.delta > 0 ? '+' : o.delta < 0 ? '−' : ''}{Math.abs(o.delta)}%</b></div>
              <div className="flex flex-col gap-2.5 border-t border-gray-100 pt-4 text-sm">
                <div className="flex justify-between gap-2"><span className="text-gray-500">Occupancy</span><b className="font-semibold text-gray-900 tabular">{range(projected(o, risk, 'occ'), ' pts')}</b></div>
                <div className="flex justify-between gap-2"><span className="text-gray-500">RevPAR</span><b className="font-semibold text-gray-900 tabular">{range(projected(o, risk, 'revpar'), '', '£')}</b></div>
                <div>
                  <div className="flex justify-between gap-2"><span className="text-gray-500">Revenue, 28 days</span><b className="font-semibold text-positive tabular">{range([pl, ph], 'k', '£')}</b></div>
                  <div className="relative mt-2 h-2 rounded-full bg-gray-100">
                    <span className="absolute top-0 h-full rounded-full bg-emerald-500" style={{ left: `${pos(pl)}%`, width: `${Math.max(2, pos(ph) - pos(pl))}%` }} />
                    <span className="absolute -top-0.5 h-3 w-px bg-gray-400" style={{ left: `${pos(0)}%` }} />
                  </div>
                </div>
                <div className="flex justify-between gap-2"><span className="text-gray-500">Confidence</span><b className="font-semibold text-gray-900 tabular">{Math.max(50, o.conf - (risk - 3) * 3)}%</b></div>
              </div>
              <p className="text-xs leading-relaxed text-gray-500">{o.note}</p>
            </button>
          )
        })}
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="text-sm text-gray-700"><b className="font-semibold text-gray-900">{scen[st.wsOption].label}</b> selected</div>
        <Button onClick={() => onBuild(stance)} iconRight={<ArrowRight />}>Build a change</Button>
      </Card>
    </div>
  )
}

/* ---------------------------------- Build ---------------------------------- */

const anchorsFor = (c: Code) => {
  const i = Math.max(0, codeOrder.indexOf(c))
  return { volume: 18 + i * 4, rate: 26 + i * 5, cap: 40 + i * 6 }
}

function Build({ st, set, scen, revising }: P & { scen: Scenario[]; revising?: LogicChange }) {
  const h = hotelByName(st.wsHotel)
  const o = scen[st.wsOption]
  const base = revising ? revising.from : tierOf(h)
  const draft = buildChange(h.name, st.wsOption, st.team, st.wsRisk)
  const di = draft.intent!
  const [obj, setObj] = useState<ObjKey>(di.objective)
  const [val, setVal] = useState(di.value)
  const [baseline, setBaseline] = useState(di.baseline)
  const [guard, setGuard] = useState(di.guardrail)
  const [win, setWin] = useState(di.window)
  const ob = objectives[obj]
  const pickObjective = (k: ObjKey) => { const n = objectives[k]; setObj(k); setVal(n.value); setBaseline(n.baselines[0]); setGuard(n.guardrails[0]) }
  const [track, setTrack] = useState(true)
  const [saved, setSaved] = useState(false)
  const [success, setSuccess] = useState<{ jump: Partial<AppState> } | null>(null)
  const t = st.thresholds
  const need = approvalNeed(o, t)
  const ca = anchorsFor(base), pa = anchorsFor(o.to)
  const me = who(st).name
  const ok = val > 0

  const submit = () => {
    const intent = makeIntent(obj, val, baseline, guard, win)
    let id: string
    let next: LogicChange[]
    if (revising) {
      id = revising.id
      const v = (revising.version ?? 1) + 1
      next = st.lchanges.map((c) => (c.id === id ? routeSubmitted({ ...c, to: o.to, delta: o.delta, gbp: o.gbp, version: v, revisedBy: me, pmBy: me, pmAt: '10:48, Mon 14 Dec', suggestedBy: me, intent }, t) : c))
    } else {
      const c = routeSubmitted({ ...draft, intent }, t)
      id = c.id
      next = [c, ...st.lchanges.filter((x) => x.id !== id)]
    }
    const tracked = track ? { ...st.tracked, [id]: 14 } : st.tracked
    const jump: Partial<AppState> = { screen: 'changes', reviewTab: 'status', rfilter: 'all', selR: id, reviseOf: null }
    if (need === 'none') {
      set({ lchanges: next, tracked })
      setSuccess({ jump })
      return
    }
    set({ lchanges: next, tracked, ...jump })
  }

  return (
    <div className="flex flex-col gap-4">
      {success && (
        <SuccessDialog
          title="Change applied"
          body={`Your pricing change for ${h.name} (${strategyLabel(base)} → ${strategyLabel(o.to)}) has been applied.`}
          tracked={track}
          onProgress={() => set(success.jump)}
          onClose={() => set({ wsMode: 'explore', reviseOf: null })}
        />
      )}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="p-6">
          <h3 className="text-[17px] font-semibold text-gray-900">Current vs proposed</h3>
          <div className="mt-4 overflow-hidden rounded-xl border border-gray-200">
            <div className="grid grid-cols-[1fr_1fr_1fr] gap-3 bg-gray-50/80 px-4 py-2 eyebrow"><span /><span>Current</span><span>Proposed</span></div>
            {[
              ['Strategy', <StrategyTag code={base} />, <StrategyTag code={o.to} />],
              ['Average rate', `£${h.arr}`, `£${Math.round(h.arr * (1 + o.delta / 100))}`],
              ['Volume anchor', `BAR ${ca.volume}`, `BAR ${pa.volume}`],
              ['Rate anchor', `BAR ${ca.rate}`, `BAR ${pa.rate}`],
              ['Cap anchor', `BAR ${ca.cap}`, `BAR ${pa.cap}`],
              ['Restrictions', 'None', o.key === 'lever' ? (o.delta < 0 ? '2-night midweek offer' : '2-night minimum on peak nights') : 'None'],
            ].map(([k, a, b]) => (
              <div key={k as string} className="grid grid-cols-[1fr_1fr_1fr] items-center gap-3 border-t border-gray-100 px-4 py-2.5 text-sm">
                <span className="text-gray-600">{k}</span>
                <span className="text-gray-900">{a}</span>
                <span className={cx('font-medium', a !== b ? 'text-brand-700' : 'text-gray-900')}>{b}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3">
            {([['Occupancy', range(projected(o, st.wsRisk, 'occ'), ' pts')], ['RevPAR', range(projected(o, st.wsRisk, 'revpar'), '', '£')], ['Revenue, 28 days', range(projected(o, st.wsRisk, 'profpar'), 'k', '£')]] as const).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-gray-50 p-4"><Sub>Expected {k}</Sub><div className="mt-1 text-[15px] font-semibold text-gray-900 tabular">{v}</div></div>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col gap-4 p-6">
          <div>
            <h3 className="text-[17px] font-semibold text-gray-900">Intent</h3>
            <p className="mt-0.5 text-xs text-gray-500">Required. The result is scored against this once the change is live.</p>
          </div>
          <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium text-gray-700">Objective <span className="text-red-600">*</span></span>
            <select value={obj} onChange={(e) => pickObjective(e.target.value as ObjKey)} className={cx(inputCls, 'cursor-pointer')}>
              {objKeys.map((k) => <option key={k} value={k}>{objectives[k].label}</option>)}
            </select>
            <span className="text-xs text-gray-500">Judged on {ob.metric.toLowerCase()}. {ob.hint}</span>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium text-gray-700">Target <span className="text-red-600">*</span></span>
              <span className="relative">
                <input type="number" min={1} value={val} onChange={(e) => setVal(Math.max(0, +e.target.value))} className={cx(inputCls, 'w-full pr-12')} />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[13px] text-gray-500">{ob.unit.trim()}</span>
              </span>
            </label>
            <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium text-gray-700">Judge over</span>
              <select value={win} onChange={(e) => setWin(e.target.value)} className={cx(inputCls, 'cursor-pointer')}>
                {windows.map((w) => <option key={w}>{w}</option>)}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium text-gray-700">Compared against</span>
            <select value={baseline} onChange={(e) => setBaseline(e.target.value)} className={cx(inputCls, 'cursor-pointer')}>
              {ob.baselines.map((b) => <option key={b}>{b}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium text-gray-700">Guardrail</span>
            <select value={guard} onChange={(e) => setGuard(e.target.value)} className={cx(inputCls, 'cursor-pointer')}>
              {ob.guardrails.map((g) => <option key={g}>{g}</option>)}
            </select>
          </label>
          <div className="rounded-lg bg-gray-50 px-3 py-2.5 text-[13px] text-gray-700">
            <b className="font-semibold text-gray-900">Success:</b> {ob.metric} {targetText(obj, val)} vs {baseline.toLowerCase()}, {win.toLowerCase()}.
            <div className="mt-1 text-xs text-gray-500">Scored automatically: green at target, amber from 50% of target, red below. Amber or red creates a strategy review.</div>
          </div>
          <label className="flex items-center gap-2 text-[13px] text-gray-700"><input type="checkbox" checked={track} onChange={(e) => setTrack(e.target.checked)} className="size-4 accent-brand-600" />Track this change and remind me in 14 days</label>
          <div className={cx('rounded-lg px-3 py-2.5 text-[13px]', need === 'none' ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900')}>
            {need === 'none' ? `Within your ${t.pm}% threshold, so it applies automatically.` : `${Math.abs(o.delta)}% is above the ${t.pm}% threshold, so it goes to ${clFor(h)} for approval.`}
          </div>
          <div className="mt-1 flex flex-wrap gap-2">
            <Button disabled={!ok || o.delta === 0} onClick={submit} icon={<Send />}>{need === 'none' ? 'Apply change' : 'Submit for approval'}</Button>
            <Button variant="outline" onClick={() => setSaved(true)}>{saved ? 'Draft saved' : 'Save as draft'}</Button>
          </div>
          {o.delta === 0 && <p className="text-xs text-gray-500">This option keeps the current strategy, so there is nothing to submit.</p>}
          <p className="text-xs text-gray-500">{codeInfo[o.to].desc}</p>
        </Card>
      </div>
    </div>
  )
}

/* ------------------------------ Success dialog ------------------------------ */

function SuccessDialog({ title, body, tracked, onProgress, onClose }: { title: string; body: string; tracked: boolean; onProgress: () => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/25 p-5" role="dialog" aria-modal="true" aria-labelledby="success-title">
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-surface p-6 shadow-2xl">
        <span className="flex size-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><CircleCheck className="size-6" /></span>
        <h2 id="success-title" className="mt-4 text-xl font-semibold tracking-tight text-gray-900">{title}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-gray-700">{body} It is being processed and usually goes live within the hour.</p>
        <p className="mt-3 rounded-lg bg-gray-50 px-3 py-2.5 text-[13px] leading-relaxed text-gray-700">
          {tracked ? 'You can keep track of it, and its results, in the ' : 'You can find it in the '}<b className="font-semibold text-gray-900">Progress</b> tab.{tracked && ' We will remind you to review it in 14 days.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Done</Button>
          <Button onClick={onProgress} iconRight={<ArrowRight />}>View in Progress</Button>
        </div>
      </div>
    </div>
  )
}

/* --------------------------------- Overrides --------------------------------- */

type OverrideState = { closeOn: boolean; closeCutoff: string; pullOn: boolean; sites: Set<string>; losOn: boolean; los: number; minLosOn: boolean; minLos: number }
const noOverrides: OverrideState = { closeOn: false, closeCutoff: '2 days before arrival', pullOn: false, sites: new Set(channels), losOn: false, los: 5, minLosOn: false, minLos: 2 }
const cutoffs = ['Same day as arrival', '1 day before arrival', '2 days before arrival', '3 days before arrival', '7 days before arrival']
const overrideCount = (o: OverrideState) => [o.closeOn, o.losOn, o.minLosOn].filter(Boolean).length
const overrideSignals = (o: OverrideState): [string, string][] => [
  ...(o.closeOn ? [['Close to booking', `Sales close ${o.closeCutoff.toLowerCase()}`] as [string, string]] : []),
  ...(o.pullOn ? [['Withdraw hotel from sale', o.sites.size === channels.length ? 'All sites' : [...o.sites].join(', ')] as [string, string]] : []),
  ...(o.losOn ? [['Maximum length of stay', `${o.los} ${o.los === 1 ? 'night' : 'nights'}`] as [string, string]] : []),
  ...(o.minLosOn ? [['Minimum length of stay', `${o.minLos} ${o.minLos === 1 ? 'night' : 'nights'}`] as [string, string]] : []),
]

function Overrides({ value, onChange, children }: { value: OverrideState; onChange: (v: OverrideState) => void; children?: React.ReactNode }) {
  const n = overrideCount(value)
  const upd = (p: Partial<OverrideState>) => onChange({ ...value, ...p })
  const toggleRow = (on: boolean, label: string, hint: string, flip: () => void) => (
    <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-gray-700">
      <input type="checkbox" checked={on} onChange={flip} className="mt-0.5 size-4 flex-none cursor-pointer rounded border-gray-300 accent-[var(--color-brand-600)]" />
      <span><b className="font-semibold text-gray-900">{label}</b><span className="block text-xs text-gray-500">{hint}</span></span>
    </label>
  )
  return (
    <details className="group border-t border-gray-100 pt-6">
      <summary className="inline-flex cursor-pointer list-none items-center gap-2 text-[14px] font-semibold text-gray-900">
        <ChevronRight className="size-4 text-gray-500 transition-transform group-open:rotate-90" />Overrides
        {n > 0 && <span className="rounded-md bg-brand-600 px-1.5 text-xs leading-5 font-semibold text-white no-underline">{n} on</span>}
      </summary>
      <div className="mt-3 flex flex-col gap-5 border-l-4 border-gray-200 pl-5">
        {children}
        <div className="flex flex-col gap-2.5">
          {toggleRow(value.closeOn, 'Close to booking', 'Stop taking new bookings for these nights ahead of arrival.', () => upd({ closeOn: !value.closeOn }))}
          {value.closeOn && (
            <label className="ml-6.5 flex flex-col gap-1.5 text-xs text-gray-500">Close sales
              <select aria-label="Close to booking cut-off" value={value.closeCutoff} onChange={(e) => upd({ closeCutoff: e.target.value })} className={cx(inputCls, 'w-fit cursor-pointer')}>{cutoffs.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
          )}
        </div>
        <div className="flex flex-col gap-2.5">
          {toggleRow(value.minLosOn, 'Limit minimum length of stay', 'Stop guests booking stays shorter than this.', () => upd({ minLosOn: !value.minLosOn }))}
          {value.minLosOn && (
            <label className="ml-6.5 flex items-center gap-2 text-[13px] text-gray-600">At least
              <input aria-label="Minimum nights" type="number" min={1} value={value.minLos} onChange={(e) => upd({ minLos: Math.max(1, Number(e.target.value)) })} className="h-9 w-20 rounded-lg border border-gray-200 px-2 text-[13px] text-gray-800 tabular" />nights
            </label>
          )}
        </div>
        <div className="flex flex-col gap-2.5">
          {toggleRow(value.losOn, 'Limit maximum length of stay', 'Stop guests booking stays longer than this.', () => upd({ losOn: !value.losOn }))}
          {value.losOn && (
            <label className="ml-6.5 flex items-center gap-2 text-[13px] text-gray-600">Up to
              <input aria-label="Maximum nights" type="number" min={1} value={value.los} onChange={(e) => upd({ los: Math.max(1, Number(e.target.value)) })} className="h-9 w-20 rounded-lg border border-gray-200 px-2 text-[13px] text-gray-800 tabular" />nights
            </label>
          )}
        </div>
      </div>
    </details>
  )
}

/* ---------------------------- Room and rate changes ---------------------------- */

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const nightsBetween = (from: string, to: string, days: Set<number>) => {
  let n = 0
  for (let d = new Date(from + 'T00:00:00Z'); d <= new Date(to + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) if (days.has((d.getUTCDay() + 6) % 7)) n++
  return n
}
const fmtDate = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Changes for many hotels are raised one per region, so each approver gets a manageable item rather than hundreds. */
const BATCH = 12
const CONFIRM_ABOVE = 50
const regionSummary = (hs: EstateHotel[]) => { const m = new Map<string, number>(); hs.forEach((h) => m.set(h.region, (m.get(h.region) ?? 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r} ${n}`).join(' · ') }

function ConfirmDialog({ hotels, units, verb, route, onCancel, onConfirm }: { hotels: EstateHotel[]; units: number; verb: string; route: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/25 p-5" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-surface p-6 shadow-2xl">
        <h2 id="confirm-title" className="text-xl font-semibold tracking-tight text-gray-900">{verb} for {hotels.length} hotels?</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-gray-700">This is a large change. Check the hotels before you continue.</p>
        <div className="mt-4 rounded-lg bg-gray-50 px-3 py-2.5 text-[13px] leading-relaxed text-gray-700">
          <div><b className="font-semibold text-gray-900">Where:</b> {regionSummary(hotels)}</div>
          <div className="mt-1"><b className="font-semibold text-gray-900">Raised as:</b> {units} {units === 1 ? 'change' : 'changes'}, one per region</div>
          <div className="mt-1"><b className="font-semibold text-gray-900">What happens:</b> {route}</div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>Back to editing</Button>
          <Button onClick={onConfirm} icon={<Send />}>{verb}</Button>
        </div>
      </div>
    </div>
  )
}

/** A toggle chip. A plus invites a tap; a tick marks what is chosen. */
function Chip({ on, onClick, disabled, children }: { on: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={cx('inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium whitespace-nowrap transition-colors disabled:cursor-default disabled:opacity-40', on ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-gray-200 bg-surface text-gray-700 hover:border-gray-300')}>
      {on ? <Check className="size-3.5" /> : <Plus className="size-3.5 text-gray-400" />}{children}
    </button>
  )
}

/** One choice section: a count, one Select all / Clear control, and options grouped under small labels. */
function ChipSection({ title, groups, value, onChange, collapsible, open, setOpen, unit, embedded }: { title: string; groups: [string, readonly string[]][]; value: Set<string>; onChange: (v: Set<string>) => void; collapsible?: boolean; open?: boolean; setOpen?: (o: boolean) => void; unit?: string; embedded?: boolean }) {
  const all = groups.flatMap(([, items]) => [...items])
  const full = value.size === all.length
  const folded = collapsible && !open
  const btn = 'h-8 cursor-pointer rounded-lg border border-gray-200 bg-surface px-3 text-[13px] font-medium text-gray-800 hover:bg-gray-50'
  return (
    <div className={embedded ? '' : 'py-4 first:pt-0'}>
      <div className={cx('flex items-center gap-3', embedded ? 'justify-end' : 'justify-between')}>
        {!embedded && <div className="text-[14px] font-semibold text-gray-900">{title} <span className="ml-1 text-[13px] font-normal text-gray-500 tabular">{value.size} of {all.length}</span></div>}
        {folded ? <button type="button" onClick={() => setOpen?.(true)} className={btn}>Edit</button> : (
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => onChange(full ? new Set() : new Set(all))} className={btn}>{full ? 'Clear all' : 'Select all'}</button>
            {collapsible && <button type="button" onClick={() => setOpen?.(false)} className={btn}>Done</button>}
          </div>
        )}
      </div>
      {folded ? (
        <p className="mt-2 text-[13px] text-gray-600">{full ? `All ${all.length}${unit ? ' ' + unit : ''}` : value.size === 0 ? 'None chosen' : [...value].join(', ')}</p>
      ) : (
        <div className="mt-3 flex flex-col gap-2.5">
          {groups.map(([label, items]) => (
            <div key={label} className="grid grid-cols-[110px_minmax(0,1fr)] items-start gap-3">
              <span className="pt-2 text-xs text-gray-500">{label}</span>
              <div className="flex flex-wrap gap-2">{items.map((i) => <Chip key={i} on={value.has(i)} onClick={() => onChange(toggle(value, i))}>{i}</Chip>)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const roomGroups: [string, readonly string[]][] = [['Room', ['Double', 'Single', 'Twin', 'Family', 'Accessible']], ['Product', ['Premier Plus', 'hub by Premier Inn']]]
const rateGroups: [string, readonly string[]][] = [['Flexible', ['Flex', 'Semi-Flex']], ['Non-flexible', ['Non-Flex', 'Advance', 'Non-Flex Offer']], ['Corporate & groups', ['Corporate', 'Business', 'Group']], ['Other', ['Standard', 'Offer', 'Other']]]
const channelGroups: [string, readonly string[]][] = [['Direct', ['PI Direct Website', 'PI Direct App', 'PI Business', 'CCC', 'Front Desk/Other']], ['Online travel agents', ['Expedia', 'Booking.com', 'Other OTA']], ['Other', ['TMC', 'Groups', 'Offline']]]

function chosenLabel(value: Set<string>, all: readonly string[], plural: string) {
  if (value.size === 0) return 'None chosen'
  if (value.size === all.length) return `All ${all.length} ${plural}`
  return [...value].join(', ')
}

function ChoiceReveal({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  return (
    <details className="group border-t border-gray-100 pt-6">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-[14px] font-semibold text-gray-900">
        <ChevronRight className="size-4 flex-none text-gray-500 transition-transform group-open:rotate-90" />
        {title}
        <span className="min-w-0 truncate font-normal text-gray-500">{summary}</span>
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  )
}

/** Joined options where exactly one is chosen. */
function Segmented<T extends string>({ items, value, onChange, quiet }: { items: [T, string][]; value: T; onChange: (v: T) => void; quiet?: boolean }) {
  return (
    <div role="radiogroup" className={cx('inline-flex overflow-hidden rounded-lg border bg-surface', quiet ? 'border-gray-100' : 'border-gray-200')}>
      {items.map(([k, l], i) => <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)} className={cx('h-9 cursor-pointer px-4 text-[13px] font-medium transition-colors', i > 0 && (quiet ? 'border-l border-gray-100' : 'border-l border-gray-200'), quiet ? (value === k ? 'bg-gray-100 text-gray-500' : 'text-gray-400 hover:bg-gray-50') : (value === k ? 'bg-brand-50 text-brand-700' : 'text-gray-700 hover:bg-gray-50'))}>{l}</button>)}
    </div>
  )
}

/** Low, medium or high, with the reasons in plain words. */
function RiskTag({ risk }: { risk: Risk }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex-none"><div className="eyebrow mb-1">Risk</div><Badge variant={risk.band === 'Low' ? 'success' : risk.band === 'Medium' ? 'warning' : 'destructive'}>{risk.band}</Badge></div>
      <p className="min-w-0 pt-5 text-xs leading-relaxed text-gray-500">{risk.reasons.length ? risk.reasons.join('. ') + '.' : 'Small, and in line with each hotel.'}</p>
    </div>
  )
}

/** A hotel behind on occupancy, or falling on pace while rate is not already down, is pointed toward volume. Strong occupancy with rate that has not risen is pointed toward rate. */
function groupSteps(group: EstateHotel[]) {
  if (group.length === 0) return 0
  const votes = group.map((h) => {
    const pos = tradingFor([h])
    if (pos.occState === 'Behind' || (pos.paceState === 'Falling' && pos.flexState !== 'Back')) return 1
    if (pos.occState === 'Ahead' && pos.flexState !== 'Up') return -1
    return 0
  })
  return Math.round(votes.reduce<number>((a, b) => a + b, 0) / votes.length)
}

function RateBuilder({ st, set, revising, scen }: P & { revising?: LogicChange; scen: Scenario[] }) {
  // The hotels start from whatever was selected in Explore, which can be nothing. They are always editable here.
  const fromCompare = st.wsFrom === 'compare'
  const chosen = fromCompare ? scen[Math.min(st.wsOption, scen.length - 1)] : undefined
  const compareHotel = hotelByName(st.wsGroup[0] ?? st.wsHotel)
  const optionSteps = chosen ? [0, 1, 1, 2][Math.min(st.wsOption, 3)] * (chosen.delta < 0 ? 1 : chosen.delta > 0 ? -1 : 0) : 0
  const aligned = !!chosen && st.wsOption === recommendedFor(riskFromStance(st.wsStance))
  const startStance = !fromCompare ? 0 : aligned ? st.wsStance : Math.max(-2, Math.min(2, optionSteps - groupSteps([compareHotel])))
  const leverDown = chosen?.key === 'lever' && chosen.delta < 0
  const leverUp = chosen?.key === 'lever' && chosen.delta > 0
  const [sel, setSel] = useState<string[]>(() => st.wsGroup)
  const hotels = sel.map(hotelByName)
  const first0 = hotels[0] ?? hotelByName(st.wsHotel)
  // Hotels priced above demand open on the softer nights: the first weekend of the planning month, not the whole week.
  const presetSoft = !fromCompare && st.wsGroup.length > 0 && hotelsPricedAboveDemand(st.wsGroup.map(hotelByName)).length * 2 >= st.wsGroup.length
  const [rooms, setRooms] = useState<Set<string>>(new Set(['Double']))
  const [rates, setRates] = useState<Set<string>>(new Set(['Flex']))
  const [from, setFrom] = useState(presetSoft ? '2027-02-05' : '2027-02-01')
  const [to, setTo] = useState('2027-02-07')
  const [days, setDays] = useState<Set<number>>(leverDown ? new Set([0, 1, 2, 3]) : leverUp ? new Set([4, 5, 6]) : presetSoft ? new Set([4, 5, 6]) : new Set([0, 1, 2, 3, 4, 5, 6]))
  const amount = 0
  const [moves, setMoves] = useState<Moves>({})
  const [strategyView, setStrategyView] = useState<'codes' | 'both' | 'direction'>('direction')
  /** Steps added on top of the recommendation. 0 keeps the recommendation. */
  const [stance, setStance] = useState(startStance)
  const [pinned, setPinned] = useState<Moves>(() => {
    if (!fromCompare || aligned || Math.abs(groupSteps([compareHotel]) + startStance - optionSteps) < 0.05) return {}
    return { [tierOf(compareHotel)]: optionSteps }
  })
  const [discount, setDiscount] = useState<Discount>(leverDown ? 'loosen' : 'keep')
  const [chans, setChans] = useState<Set<string>>(new Set(channels))
  const [track, setTrack] = useState(true)
  const [ov, setOv] = useState<OverrideState>(leverUp ? { ...noOverrides, minLosOn: true, minLos: 2 } : noOverrides)
  const [confirming, setConfirming] = useState(false)
  const [pullAsk, setPullAsk] = useState(false)
  const [success, setSuccess] = useState<{ id: string; count: number; offSale?: boolean } | null>(null)
  const t = st.thresholds
  const me = who(st).name
  const nights = nightsBetween(from, to, days)
  const rangeNights = nightsBetween(from, to, new Set([0, 1, 2, 3, 4, 5, 6]))
  const cells = [...rooms].flatMap((room) => [...rates].map((rate) => ({ room, rate })))
  const avgOf = (h: EstateHotel) => (cells.length ? cells.reduce((b, c) => b + rateFor(h, c.room, c.rate), 0) / cells.length : h.arr)
  const avgCur = hotels.length ? hotels.reduce((a, h) => a + avgOf(h), 0) / hotels.length : 0

  // The live model: every hotel moves from its own tier by the amount chosen for that tier.
  const mix = mixOf(hotels)
  const recommendedSteps = groupSteps
  const shaped: Moves = Object.fromEntries(mix.map((m) => {
    const [lo, hi] = moveRange(m.code)
    const steps = Math.max(lo, Math.min(hi, recommendedSteps(m.hotels) + stance))
    return [m.code, steps]
  }))
  const activeMoves: Moves = strategyView === 'codes' ? moves : { ...shaped, ...pinned }
  const inputs: Inputs = { moves: activeMoves, amount, discount, rooms, channelShare: chans.size / channels.length, dayShare: rangeNights ? nights / rangeNights : 0, avgRate: avgOf }
  const results = hotels.map((h) => resultFor(h, inputs))
  const sum = hotels.length ? summarise(results) : null
  const checks = checksFor(results, discount)
  const risk = riskFor(results, checks, ov.pullOn)
  const moving = results.filter((r) => r.steps !== 0).length
  const pct = hotels.length ? results.reduce((a, r) => a + r.rateCell, 0) / hotels.length : 0
  const gbp = (avgCur * pct) / 100
  const need = approvalNeed({ delta: pct, gbp }, t)
  const channelsChanged = chans.size !== channels.length
  const changed = moving > 0 || amount !== 0 || discount !== 'keep' || channelsChanged
  const ok = hotels.length > 0 && cells.length > 0 && chans.size > 0 && nights > 0 && changed && to >= from
  const first = hotels[0] ?? first0
  const sign = (n: number) => (n >= 0 ? '+' : '−')
  const money = (n: number) => `${sign(n)}£${Math.abs(n).toFixed(0)}`
  const moveText = (rs: HotelResult[]) => [...new Set(rs.filter((r) => r.steps !== 0).map((r) => `${r.from} to ${r.to}`))].join(', ')
  const setMove = (code: Code, v: number) => setMoves({ ...moves, [code]: v })

  const units0: EstateHotel[][] = hotels.length > BATCH ? [...new Set(hotels.map((h) => h.region))].map((r) => hotels.filter((h) => h.region === r)) : hotels.map((h) => [h])
  const submit = () => {
    setConfirming(false)
    const stamp = Date.now()
    const made = units0.map((u): LogicChange => {
      const h = u[0]
      const label = u.length > 1 ? `${h.region} (${u.length} hotels)` : h.name
      const rs = u.map((x) => results.find((r) => r.h === x)!)
      const delta = Math.round((rs.reduce((a, r) => a + r.rateCell, 0) / rs.length) * 10) / 10
      const gbpU = Math.round((rs.reduce((a, r) => a + avgOf(r.h), 0) / rs.length) * delta) / 100
      const revenue = Math.round(rs.reduce((a, r) => a + (r.revparNew - r.revparNow) * 90 * nights, 0))
      const dRevpar = rs.reduce((a, r) => a + (r.revparNew - r.revparNow), 0) / rs.length
      const dOcc = rs.reduce((a, r) => a + r.occ, 0) / rs.length
      const mt = moveText(rs)
      return routeSubmitted({
        id: `rr-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${stamp}`,
        hotel: label, region: h.region, portfolio: h.portfolio,
        event: channelsChanged && moving === 0 && amount === 0 && discount === 'keep' ? `Close channels: ${channels.filter((c) => !chans.has(c)).join(', ')}` : `Rate update: ${[...rooms].join(', ')} on ${[...rates].join(', ')}${mt ? `, strategy ${mt}` : ''}`,
        dates: `${fmtDate(from)} – ${fmtDate(to)}, ${nights} nights`,
        from: rs[0].from, to: rs[0].to, delta, gbp: gbpU, hrs: 0, status: 'pending', version: 1,
        requested: '10:44, Mon 14 Dec', suggestedBy: me, pmBy: me, pmAt: '10:44, Mon 14 Dec', pmReason: 'Room and rate update',
        signals: [
          ...(u.length > 1 ? [['Hotels', `${u.length} hotels in ${h.region}`] as [string, string]] : []),
          ['Strategy moves', mt ? [...new Set(rs.filter((r) => Math.abs(r.steps) >= 0.05).map((r) => `${r.from} to ${r.to} (${Number(Math.abs(r.steps).toFixed(1))} ${Number(Math.abs(r.steps).toFixed(1)) === 1 ? 'level' : 'levels'})`))].join(', ') : 'No tier change'],
          ['Room types', [...rooms].join(', ')], ['Rate types', [...rates].join(', ')],
          ['Channels', chans.size === channels.length ? 'All channels' : [...chans].join(', ')],
          ...(discount !== 'keep' ? [['Discount model', discountLabel[discount]] as [string, string]] : []),
          ['Nights of stay', `${nights} nights, ${fmtDate(from)} – ${fmtDate(to)}`],
          ['Risk', risk.band],
          ...overrideSignals(ov),
        ],
        impact: { revpar: `${money(dRevpar)} per room night`, occ: `${sign(dOcc)}${Math.abs(dOcc).toFixed(1)} pts`, profpar: `${sign(revenue)}£${Math.abs(revenue).toLocaleString('en-GB')} over ${nights} nights` },
        intent: makeIntent('rate', Math.max(1, Math.abs(Math.round(delta))), 'Current rate', 'Occupancy no more than 2 pts below baseline', 'Next 28 days'),
      }, t)
    })
    if (revising) {
      const version = (revising.version ?? 1) + 1
      const fresh = { ...made[0], id: revising.id, hotel: revising.hotel, version, revisedBy: me, pmBy: me, pmAt: '10:48, Mon 14 Dec', suggestedBy: me }
      const next = st.lchanges.map((c) => (c.id === revising.id ? routeSubmitted(fresh, t) : c))
      const trackedRev = track ? { ...st.tracked, [revising.id]: st.tracked[revising.id] ?? 14 } : st.tracked
      if (need === 'none') {
        set({ lchanges: next, tracked: trackedRev, reviseOf: null })
        setSuccess({ id: revising.id, count: 1 })
        return
      }
      set({ lchanges: next, tracked: trackedRev, screen: 'changes', reviewTab: 'status', rfilter: 'all', selR: revising.id, reviseOf: null, wsGroup: [], wsPicked: [], wsFrom: null, wsMode: 'explore' })
      return
    }
    const tracked = track ? { ...st.tracked, ...Object.fromEntries(made.map((c) => [c.id, 14])) } : st.tracked
    if (need === 'none') {
      // Applied straight away: confirm it first, then let the user jump to Progress.
      set({ lchanges: [...made, ...st.lchanges], tracked })
      setSuccess({ id: made[0].id, count: made.length })
      return
    }
    set({ lchanges: [...made, ...st.lchanges], screen: 'changes', reviewTab: 'status', rfilter: 'all', selR: made[0].id, tracked, wsGroup: [], wsPicked: [], wsMode: 'explore' })
  }

  const toggleIn = <T,>(set0: Set<T>, v: T, up: (s: Set<T>) => void) => up(toggle(set0, v))
  const route = need === 'none' ? 'Within your thresholds. It is applied automatically.' : need === 'pm' ? 'Above the automatic limit. It goes to the Pricing Manager for approval.' : 'Above the Pricing Manager limit. It goes to the Pricing Manager, then the Commercial Lead.'
  const delta = (n: number, unit: string, dp = 1, pre = '') => <span className={cx('text-right tabular', Math.abs(n) < 0.05 ? 'text-gray-400' : n > 0 ? 'text-positive' : 'text-red-600')}>{Math.abs(n) < 0.05 ? '–' : `${n > 0 ? '+' : '−'}${pre}${Math.abs(n).toFixed(dp)}${unit}`}</span>
  const dayInfo = weekdays.map(() => ({ n: 0, date: '' }))
  for (let d = new Date(from + 'T00:00:00Z'), i = 0; d <= new Date(to + 'T00:00:00Z') && i < 400; d.setUTCDate(d.getUTCDate() + 1), i++) {
    const w = (d.getUTCDay() + 6) % 7
    dayInfo[w].n++
    if (!dayInfo[w].date) dayInfo[w].date = fmtDate(d.toISOString().slice(0, 10))
  }
  const mixNow = tierRow.map((c) => ({ code: c, n: hotels.filter((h) => tierOf(h) === c).length })).filter((m) => m.n > 0)
  const mixAfter = tierRow.map((c) => ({ code: c, n: results.filter((r) => r.to === c).length })).filter((m) => m.n > 0)
  const tierBar = (label: string, segs: { code: Code; n: number }[]) => (
    <div className="flex items-center gap-3">
      <span className="w-[4.75rem] flex-none text-xs text-gray-500">{label}</span>
      <div className="flex h-8 min-w-0 flex-1 gap-0.5">{segs.map((m) => <span key={m.code} title={strategyLabel(m.code)} className={cx('flex min-w-0 items-center justify-center overflow-hidden rounded-md border px-1 text-[11px] font-semibold tabular', codeTone[m.code])} style={{ flex: `${m.n} 1 0` }}><span className="truncate">{strategyLabel(m.code)} {m.n}</span></span>)}</div>
    </div>
  )
  const names = (hs: string[]) => hs.length <= 3 ? hs.join(', ') : `${hs.slice(0, 3).join(', ')} and ${hs.length - 3} more`
  const takeOffSale = () => {
    setPullAsk(false)
    const stamp = Date.now()
    const chan = chans.size === channels.length ? 'All channels' : [...chans].join(', ')
    const made = units0.map((u): LogicChange => {
      const h = u[0]
      const label = u.length > 1 ? `${h.region} (${u.length} hotels)` : h.name
      const at = '10:44, Mon 14 Dec'
      const base: LogicChange = {
        id: `rm-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${stamp}`,
        hotel: label, region: h.region, portfolio: h.portfolio,
        event: `Take off sale: ${chan}`,
        dates: `${fmtDate(from)} – ${fmtDate(to)}, ${nights} nights`,
        from: 'V', to: 'V', delta: 0, gbp: 0, hrs: 0, status: 'pending_cl', removal: true,
        requested: at, suggestedBy: me, pmBy: me, pmAt: at, pmReason: 'Not enough time to decide the rate change', version: 1,
        signals: [
          ...(u.length > 1 ? [['Hotels', `${u.length} hotels in ${h.region}`] as [string, string]] : []),
          ['Channels', chan],
          ['Nights of stay', `${nights} nights, ${fmtDate(from)} – ${fmtDate(to)}`],
          ['Reason', 'Not enough time to decide the rate change'],
        ],
        impact: { revpar: 'n/a', occ: 'n/a', profpar: 'n/a' },
      }
      return st.persona === 'cl' ? { ...base, status: 'processing', clBy: me, clAt: at } : base
    })
    set({ lchanges: [...made, ...st.lchanges] })
    setSuccess({ id: made[0].id, count: made.length, offSale: true })
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      {success && (
        <SuccessDialog
          title={success.count > 1 ? `${success.count} changes applied` : 'Change applied'}
          body={success.offSale ? `${hotels.length} ${hotels.length === 1 ? 'hotel has' : 'hotels have'} been taken off sale. The rate change was not applied.` : success.count > 1 || hotels.length > 1 ? `Your rate change for ${hotels.length} hotels has been applied.` : `Your rate change for ${first.name} has been applied.`}
          tracked={track}
          onProgress={() => set({ screen: 'changes', reviewTab: 'status', rfilter: 'all', selR: success.id, wsGroup: [], wsPicked: [], wsMode: 'explore' })}
          onClose={() => set({ wsGroup: [], wsPicked: [], wsMode: 'explore' })}
        />
      )}
      {confirming && <ConfirmDialog hotels={hotels} units={units0.length} verb={need === 'none' ? 'Apply change' : 'Submit for approval'} route={route} onCancel={() => setConfirming(false)} onConfirm={submit} />}
      {pullAsk && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/25 p-5" role="dialog" aria-modal="true" aria-labelledby="offsale-title">
          <div className="w-full max-w-md rounded-xl border border-gray-200 bg-surface p-6 shadow-2xl">
            <h2 id="offsale-title" className="text-xl font-semibold tracking-tight text-gray-900">Take {hotels.length} {hotels.length === 1 ? 'hotel' : 'hotels'} off sale?</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-gray-700">These hotels come off sale for {nights} {nights === 1 ? 'night' : 'nights'} ({fmtDate(from)} – {fmtDate(to)}) on {chans.size === channels.length ? 'all channels' : [...chans].join(', ') || 'no channels'}. The rate change you are building will not be applied. Existing bookings are not cancelled.</p>
            <p className="mt-3 text-[13px] text-gray-700"><b className="font-semibold text-gray-900">Hotels:</b> {names(hotels.map((h) => h.name))}</p>
            <p className="mt-1 text-[13px] text-gray-700"><b className="font-semibold text-gray-900">Where:</b> {regionSummary(hotels)}</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPullAsk(false)}>Back to editing</Button>
              <Button className="bg-red-600 text-white hover:bg-red-700" disabled={hotels.length === 0 || chans.size === 0 || nights === 0} onClick={takeOffSale}>Take off sale</Button>
            </div>
          </div>
        </div>
      )}
      <Card className="flex flex-col gap-7 p-6">
        {hotels.length > 0 && (
          <div className="flex gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-[13px] leading-relaxed text-gray-800">
            <Info className="mt-0.5 size-4 flex-none text-brand-700" aria-hidden />
            <div>
              <strong className="font-semibold text-gray-900">Recommendations applied</strong>
              <p className="mt-1">{chosen
                ? `You chose ${chosen.label} in Compare scenarios. ${leverDown ? 'The midweek offer is set as looser discounts on Monday to Thursday.' : leverUp ? 'The 2-night minimum is set on Friday to Sunday.' : 'The strategy starts from that option.'} Adjust anything that should be different.`
                : hotelsPricedAboveDemand(hotels).length * 2 >= hotels.length
                  ? 'These hotels are priced above current demand. The strategy lowers rates on softer nights and weekends. It also lowers rates for bookings made closer to arrival. It does not increase discounts. Adjust anything that should be different.'
                  : 'These choices are already set from the recommendation for the hotels selected. The proposed strategy is the starting point. Adjust anything that should be different.'}</p>
            </div>
          </div>
        )}

        <HotelSelection pool={estateHotels.filter((h) => inPortfolio(h, st.portfolio))} sel={sel} onChange={setSel} preset={st.wsFilter} />

        <div className="border-t border-gray-100 pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-[14px] font-semibold text-gray-900">Nights of stay</div>
            <span className="text-xs text-gray-500 tabular">{nights} of {rangeNights} nights included</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-gray-600">
            <input aria-label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10 rounded-lg border border-gray-200 px-3 text-[13px] text-gray-800" />–
            <input aria-label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-10 rounded-lg border border-gray-200 px-3 text-[13px] text-gray-800" />
            <span className="ml-1 tabular">{rangeNights} {rangeNights === 1 ? 'night' : 'nights'}</span>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-2">
            {weekdays.map((d, i) => {
              const on = days.has(i) && dayInfo[i].n > 0
              return (
                <button key={d} type="button" aria-pressed={on} disabled={dayInfo[i].n === 0} onClick={() => toggleIn(days, i, setDays)} className={cx('flex h-14 cursor-pointer flex-col items-center justify-center rounded-lg border text-center transition-colors disabled:cursor-default disabled:opacity-40', on ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-gray-200 bg-surface text-gray-700 hover:border-gray-300')}>
                  <span className="text-[13px] font-semibold">{d}</span>
                  <span className="text-[11px] font-normal text-gray-500 tabular">{dayInfo[i].n === 0 ? '–' : rangeNights > 7 ? `${dayInfo[i].n} nights` : dayInfo[i].date}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="border-t border-gray-100 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-semibold text-gray-900">Strategy setting</div>
              <div className="mt-0.5 text-xs text-gray-500">Applies to {rooms.size} room {rooms.size === 1 ? 'type' : 'types'} on {chans.size} {chans.size === 1 ? 'channel' : 'channels'}</div>
            </div>
            <Segmented quiet items={[['direction', 'A · Slider'], ['codes', 'B · Volume and rate'], ['both', 'C · Both']]} value={strategyView} onChange={(v) => { setStrategyView(v); setPinned({}) }} />
          </div>
          {hotels.length === 0 ? <p className="mt-2 text-sm text-gray-500">Choose hotels to see the mix of volume and rate.</p> : (
            <>
              {strategyView !== 'direction' && <div className="mt-3 flex flex-col gap-1.5">{tierBar('Now', mixNow)}{tierBar('Proposed', mixAfter)}</div>}
              {strategyView !== 'codes' && (
                <div className="mt-4">
                  <div className="flex items-center justify-between gap-3 text-xs text-gray-500">
                    <span>Less risk</span>
                    <span className="font-medium text-gray-900">{Math.abs(stance) < 0.05 ? 'Recommended' : stance > 0 ? `More risk · ${stance.toFixed(1)} softer` : `Less risk · ${Math.abs(stance).toFixed(1)} firmer`}</span>
                    <span className="text-right">More risk</span>
                  </div>
                  <input aria-label="How much risk to take versus the recommendation" type="range" min={-2} max={2} step="any" value={stance} onChange={(e) => { setStance(Number(e.target.value)); setPinned({}) }} className="mt-3 w-full accent-[var(--color-brand-600)]" />
                  <p className="mt-1.5 text-xs text-gray-500">More risk lowers the rate further to lift occupancy. Less risk holds the price higher and leaves occupancy lower.</p>
                </div>
              )}
              {strategyView !== 'direction' && (
                <>
                  <div className="mt-4 divide-y divide-gray-100">
                    {mix.map((m) => {
                      const st0 = activeMoves[m.code] ?? 0
                      const cur = tierRow.indexOf(m.code)
                      const target = targetOf(m.code, st0)
                      return (
                        <div key={m.code} className="grid grid-cols-[150px_minmax(0,1fr)] items-start gap-3 py-2.5">
                          <div className="flex items-center gap-2.5 pt-0.5">
                            <CodeChip code={m.code} />
                            <div className="text-[13px] leading-tight"><b className="font-semibold text-gray-900 tabular">{m.hotels.length} {m.hotels.length === 1 ? 'hotel' : 'hotels'}</b><div className="text-xs text-gray-500">{Math.abs(st0) < 0.05 ? 'No change' : `Moves ${Number(Math.abs(st0).toFixed(1))} ${Number(Math.abs(st0).toFixed(1)) === 1 ? 'tier' : 'tiers'}`}</div></div>
                          </div>
                          <div role="radiogroup" aria-label={`New setting for ${strategyLabel(m.code)} hotels`} className="grid grid-cols-6 gap-1.5">
                            {tierRow.map((t, i) => (
                              <div key={t} className="flex flex-col items-center gap-1">
                                <button type="button" role="radio" aria-checked={t === target} aria-label={i === cur ? `${strategyLabel(t)}, current setting` : `Move ${strategyLabel(m.code)} hotels to ${strategyLabel(t)}`} onClick={() => strategyView === 'codes' ? setMove(m.code, i - cur) : setPinned({ ...pinned, [m.code]: i - cur })} className={cx('flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border px-0.5 text-center text-[10px] leading-tight font-medium transition-colors', t === target ? codeTone[t] + ' font-semibold' : 'border-gray-200 bg-surface text-gray-600 hover:bg-gray-50', i === cur && t !== target && 'border-dashed border-gray-500')}><span className="line-clamp-2">{strategyLabel(t)}</span></button>
                                <span className={cx('text-[11px] text-gray-500', i !== cur && 'invisible')} aria-hidden={i !== cur}>Now</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="grid grid-cols-[150px_minmax(0,1fr)] gap-3">
                    <span />
                    <div className="flex items-center justify-between gap-3 text-xs text-gray-500"><span>← Higher rates, lower occupancy</span><span className="text-right">Lower rates, higher occupancy →</span></div>
                  </div>
                </>
              )}
            </>
          )}
        </div>

        <ChoiceReveal title="Room types" summary={chosenLabel(rooms, roomGroups.flatMap(([, items]) => items), 'room types')}>
          <ChipSection embedded title="Room types" groups={roomGroups} value={rooms} onChange={setRooms} />
        </ChoiceReveal>
        <ChoiceReveal title="Rate types" summary={chosenLabel(rates, rateGroups.flatMap(([, items]) => items), 'rate types')}>
          <ChipSection embedded title="Rate types" groups={rateGroups} value={rates} onChange={setRates} />
        </ChoiceReveal>
        <ChoiceReveal title="Channels" summary={chosenLabel(chans, channelGroups.flatMap(([, items]) => items), 'channels')}>
          <ChipSection embedded title="Channels" groups={channelGroups} value={chans} onChange={setChans} />
        </ChoiceReveal>

        <details className="group border-t border-gray-100 pt-6">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[14px] font-semibold text-gray-900"><ChevronRight className="size-4 text-gray-500 transition-transform group-open:rotate-90" />Discount model <span className="font-normal text-gray-500">{discountLabel[discount]}</span></summary>
          <div className="mt-3"><Segmented items={(['keep', 'tighten', 'loosen'] as Discount[]).map((d) => [d, discountLabel[d]] as [Discount, string])} value={discount} onChange={setDiscount} /></div>
          <p className="mt-2 text-xs text-gray-500">{discount === 'keep' ? 'Discount classes stay as they are.' : discount === 'tighten' ? 'Closes the lowest discount class and shortens promotion windows. Lifts rate, costs a little occupancy.' : 'Opens the lowest discount class for longer. Helps occupancy, dilutes rate.'}</p>
        </details>

        <Overrides value={ov} onChange={setOv} />
      </Card>

      <Card className="flex flex-col xl:sticky xl:top-0 xl:max-h-[calc(100vh-13rem)] xl:overflow-y-auto scroll-visible">
        <div className="flex flex-col gap-5 p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-1.5 text-[17px] font-semibold text-gray-900">Live preview <span title="Illustrative estimate from a simple price-response model. Treat the figures as directional, not a forecast." className="cursor-help text-gray-400"><Info className="size-4" aria-label="About this estimate" /></span></h3>
              <span title={risk.reasons.join('. ') || 'Small, and in line with each hotel.'}><Badge variant={risk.band === 'Low' ? 'success' : risk.band === 'Medium' ? 'warning' : 'destructive'}>{risk.band} risk</Badge></span>
            </div>
            <div className="mt-1 text-[13px] text-gray-500 tabular">{hotels.length} {hotels.length === 1 ? 'hotel' : 'hotels'} · {nights} {nights === 1 ? 'night' : 'nights'} · {cells.length} rate {cells.length === 1 ? 'cell' : 'cells'}</div>
          </div>

          {!sum ? <div className="text-sm text-gray-500">Choose a hotel to see the effect.</div> : cells.length === 0 ? <div className="text-sm text-gray-500">Choose at least one room type and rate type.</div> : (
            <div>
              <div className="grid grid-cols-[minmax(0,1.4fr)_64px_88px_76px] gap-2 border-b border-gray-200 pb-2 eyebrow"><span /><span className="text-right">Now</span><span className="text-right">Proposed</span><span className="text-right">Change</span></div>
              {([
                ['Rate', cells.map((c) => { const cur = Math.round(hotels.reduce((a, x) => a + rateFor(x, c.room, c.rate), 0) / hotels.length); return { label: `${c.room} · ${c.rate}`, now: `£${cur}`, after: `£${Math.round(cur * (1 + pct / 100))}`, d: delta(pct, '%') } })],
                ['Impact', [
                  { label: 'RevPAR', now: `£${sum.revpar[0].toFixed(1)}`, after: `£${sum.revpar[1].toFixed(1)}`, d: delta(sum.revpar[1] - sum.revpar[0], '', 1, '£') },
                  { label: 'Occupancy', now: `${sum.occ[0].toFixed(1)}%`, after: `${sum.occ[1].toFixed(1)}%`, d: delta(sum.occ[1] - sum.occ[0], ' pts') },
                  { label: 'ARR', now: `£${sum.arr[0].toFixed(1)}`, after: `£${sum.arr[1].toFixed(1)}`, d: delta(sum.arr[1] - sum.arr[0], '', 1, '£') },
                ]],
                ['Compared to last year', [
                  { label: 'Pace', now: fmtPts(sum.before.paceYoY), after: fmtPts(sum.after.paceYoY), d: delta(sum.after.paceYoY - sum.before.paceYoY, ' pts') },
                  { label: 'Flex rate', now: fmtPct(sum.before.flexYoY), after: fmtPct(sum.after.flexYoY), d: delta(sum.after.flexYoY - sum.before.flexYoY, ' pts') },
                ]],
              ] as [string, { label: string; strong?: boolean; now: string; after: string; d: React.ReactNode }[]][]).map(([group, rows]) => (
                <div key={group}>
                  <div className="pt-3 pb-1 text-[14px] font-semibold text-gray-900">{group}</div>
                  {rows.map((r) => (
                    <div key={r.label} className="grid grid-cols-[minmax(0,1.4fr)_64px_88px_76px] items-center gap-2 border-b border-gray-100 py-2 text-[14px] tabular last:border-b-0">
                      <span className={cx('truncate', r.strong ? 'font-semibold text-gray-900' : 'text-gray-800')}>{r.label}</span><span className="text-right text-gray-500">{r.now}</span><span className="text-right font-semibold text-gray-900">{r.after}</span>{r.d}
                    </div>
                  ))}
                </div>
              ))}
              {moving > 0 && (
                <details className="group mt-1 border-t border-gray-200">
                  <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[14px] text-gray-800">RevPAR by strategy group<ChevronDown className="size-4 text-gray-500 transition-transform group-open:rotate-180" /></summary>
                  {mix.filter((m) => Math.abs(activeMoves[m.code] ?? 0) >= 0.05).map((m) => {
                    const rs = results.filter((r) => r.from === m.code)
                    const now = rs.reduce((a, r) => a + r.revparNow, 0) / rs.length, nw = rs.reduce((a, r) => a + r.revparNew, 0) / rs.length
                    return (
                      <div key={m.code} className="grid grid-cols-[minmax(0,1.4fr)_64px_88px_76px] items-center gap-2 border-t border-gray-100 py-2 text-[14px] tabular">
                        <span className="flex min-w-0 items-center gap-1.5"><CodeChip code={m.code} />→<CodeChip code={rs[0].to} /><span className="truncate text-xs text-gray-500">{rs.length} {rs.length === 1 ? 'hotel' : 'hotels'}</span></span>
                        <span className="text-right text-gray-500">£{now.toFixed(1)}</span><span className="text-right font-semibold text-gray-900">£{nw.toFixed(1)}</span>{delta(nw - now, '', 1, '£')}
                      </div>
                    )
                  })}
                </details>
              )}
            </div>
          )}

          <details className="group border-t border-gray-100 pt-5">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-medium text-gray-800">
              <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" />Checks on this change
              {changed && hotels.length > 0 && (() => { const bad = checks.filter((c) => c.level === 'contradiction').length, warn = checks.filter((c) => c.level === 'warning').length; return bad ? <Badge variant="destructive">{bad} {bad === 1 ? 'conflict' : 'conflicts'}</Badge> : warn ? <Badge variant="warning">{warn} {warn === 1 ? 'warning' : 'warnings'}</Badge> : <Badge variant="success">Clear</Badge> })()}
            </summary>
            {hotels.length === 0 || !changed ? <p className="mt-2 text-sm text-gray-500">Move a strategy group, change discounts or set a rate change to see how it fits each hotel.</p> : checks.length === 0 ? (
              <p className="mt-2 flex items-start gap-2 text-sm text-gray-700"><CircleCheck className="mt-0.5 size-4 flex-none text-positive" />No contradictions. The change agrees with each hotel's position against last year.</p>
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                {checks.map((c) => (
                  <div key={c.id} className={cx('rounded-lg border px-3 py-2.5', c.level === 'contradiction' ? 'border-red-200 bg-red-50/60' : c.level === 'warning' ? 'border-amber-200 bg-amber-50/60' : 'border-emerald-200 bg-emerald-50/60')}>
                    <div className="flex items-start gap-2 text-[13px] font-semibold text-gray-900">
                      {c.level === 'fit' ? <CircleCheck className="mt-0.5 size-4 flex-none text-positive" /> : <TriangleAlert className={cx('mt-0.5 size-4 flex-none', c.level === 'contradiction' ? 'text-red-600' : 'text-amber-600')} />}
                      <span>{c.title} <span className="font-normal text-gray-500">· {c.hotels.length} {c.hotels.length === 1 ? 'hotel' : 'hotels'}</span></span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-gray-700">{c.detail}</p>
                    <p className="mt-1 text-xs text-gray-500">{names(c.hotels)}</p>
                  </div>
                ))}
              </div>
            )}
          </details>
        </div>

        <div className="sticky bottom-0 mt-auto border-t border-gray-200 bg-surface p-6 pt-4">
          <div className={cx('rounded-lg px-3 py-2 text-[13px]', need === 'none' ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900')}>{route}</div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-[13px] text-gray-700"><input type="checkbox" checked={track} onChange={() => setTrack(!track)} className="size-4 cursor-pointer rounded border-gray-300 accent-[var(--color-brand-600)]" />Track this change and remind me in 14 days</label>
          <Button className="mt-3 w-full" disabled={!ok} onClick={() => (hotels.length > CONFIRM_ABOVE ? setConfirming(true) : submit())} icon={null}>{need === 'none' ? 'Apply change' : 'Submit for approval'}{hotels.length > 1 ? ` (${hotels.length} hotels)` : ''}</Button>
          <button type="button" disabled={hotels.length === 0} onClick={() => setPullAsk(true)} className="mt-2 w-full cursor-pointer py-1.5 text-center text-[13px] font-medium text-red-600 hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline">Take {hotels.length} {hotels.length === 1 ? 'hotel' : 'hotels'} off sale</button>
        </div>
      </Card>
    </div>
  )
}
