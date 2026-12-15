import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Pencil, Search, X } from 'lucide-react'
import { countries, cityOf, tierOf, type EstateHotel } from '../flow'
import { strategyLabel, type WsFilter } from '../data'
import { segmentOf } from '../insights'
import { Button, Pill, cx } from '../components/ui'

const statusOf = (gap: number) => (gap < -1 ? 'Behind plan' : gap > 1 ? 'Ahead of plan' : 'On plan')
const gapText = (g: number) => `${g >= 0 ? '+' : '−'}${Math.abs(g).toFixed(1)}%`
const gapCls = (g: number) => (g < 0 ? 'text-red-600' : 'text-positive')
const byRegion = (hs: EstateHotel[]) => {
  const m = new Map<string, number>()
  hs.forEach((h) => m.set(h.region, (m.get(h.region) ?? 0) + 1))
  return [...m].sort((a, b) => b[1] - a[1])
}

function Tri({ state, onChange, label }: { state: 'all' | 'some' | 'none'; onChange: () => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { if (ref.current) ref.current.indeterminate = state === 'some' }, [state])
  return <input ref={ref} type="checkbox" aria-label={label} checked={state === 'all'} onChange={onChange} className="size-4 flex-none cursor-pointer rounded border-gray-300 accent-[var(--color-brand-600)]" />
}

/** The "Hotels" block of Build a change: a count and chips, with a drawer to edit them. Built to cope with hundreds of hotels. */
export function HotelSelection({ pool, sel, onChange, preset }: { pool: EstateHotel[]; sel: string[]; onChange: (v: string[]) => void; preset?: WsFilter }) {
  const [open, setOpen] = useState(sel.length === 0)
  const [showAll, setShowAll] = useState(false)
  const chosen = useMemo(() => new Set(sel), [sel])
  const hotels = pool.filter((h) => chosen.has(h.name))
  const shown = showAll ? hotels : hotels.slice(0, 3)
  const more = hotels.length - shown.length
  const chip = 'inline-flex h-8 w-52 items-center gap-1 rounded-lg bg-brand-50 px-2.5 text-[13px] font-medium text-brand-700'
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div className="text-[14px] font-semibold text-gray-900">Hotels <span className="ml-1 font-normal text-gray-500 tabular">{hotels.length} selected</span></div>
        <Button variant="outline" size="sm" icon={<Pencil />} onClick={() => setOpen(true)}>Edit selection</Button>
      </div>
      {hotels.length === 0 ? (
        <p className="mt-2 text-sm text-gray-500">No hotels selected.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {shown.map((h) => (
            <span key={h.name} className={chip}>
              <span className="min-w-0 flex-1 truncate">{h.name}</span>
              <button aria-label={`Remove ${h.name}`} onClick={() => onChange(sel.filter((n) => n !== h.name))} className="flex size-4 flex-none cursor-pointer items-center justify-center rounded-full hover:bg-brand-100"><X className="size-3" /></button>
            </span>
          ))}
          {more > 0 && <button type="button" onClick={() => setShowAll(true)} className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-gray-200 bg-surface px-3 text-[13px] font-medium text-gray-800 hover:bg-gray-50">+{more} more</button>}
          {showAll && hotels.length > 3 && <button type="button" onClick={() => setShowAll(false)} className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-gray-200 bg-surface px-3 text-[13px] font-medium text-gray-800 hover:bg-gray-50">Show less</button>}
        </div>
      )}
      {open && <HotelDrawer pool={pool} sel={sel} onChange={onChange} preset={preset} onClose={() => setOpen(false)} />}
    </div>
  )
}

type Node = { key: string; label: string; hs: EstateHotel[] }

function HotelDrawer({ pool, sel, onChange, preset, onClose }: { pool: EstateHotel[]; sel: string[]; onChange: (v: string[]) => void; preset?: WsFilter; onClose: () => void }) {
  const [q, setQ] = useState(preset?.q ?? '')
  const [stats, setStats] = useState<string[]>(preset?.stats ?? [])
  const [tiers, setTiers] = useState<string[]>(preset?.tiers ?? [])
  const [regions, setRegions] = useState<string[]>(preset?.regions ?? [])
  const [cities, setCities] = useState<string[]>(preset?.cities ?? [])
  const [segments, setSegments] = useState<string[]>(preset?.segments ?? [])
  const [countrySel, setCountrySel] = useState<string[]>(preset?.countries ?? [])
  const [tab, setTab] = useState<'choose' | 'selected'>('choose')
  const [open, setOpen] = useState<Set<string>>(new Set(['United Kingdom']))
  const chosen = useMemo(() => new Set(sel), [sel])

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  const narrowed = !!q || stats.length > 0 || tiers.length > 0 || regions.length > 0 || cities.length > 0 || segments.length > 0 || countrySel.length > 0
  const ql = q.trim().toLowerCase()
  const matching = useMemo(
    () => pool.filter((h) => (!ql || [h.name, cityOf(h), h.region].some((v) => v.toLowerCase().includes(ql))) && (!stats.length || stats.includes(statusOf(h.gap))) && (!tiers.length || tiers.includes(tierOf(h))) && (!regions.length || regions.includes(h.region)) && (!cities.length || cities.includes(cityOf(h))) && (!segments.length || segments.includes(segmentOf(h))) && (!countrySel.length || countrySel.includes(h.country ?? 'United Kingdom'))),
    [pool, ql, stats, tiers, regions, cities, segments, countrySel],
  )
  const applied = [
    ...countrySel.map((v) => ({ v, remove: () => setCountrySel(countrySel.filter((x) => x !== v)) })),
    ...regions.map((v) => ({ v, remove: () => setRegions(regions.filter((x) => x !== v)) })),
    ...cities.map((v) => ({ v, remove: () => setCities(cities.filter((x) => x !== v)) })),
    ...segments.map((v) => ({ v, remove: () => setSegments(segments.filter((x) => x !== v)) })),
  ]
  const forceOpen = narrowed && matching.length <= 80

  const tree = useMemo(() => {
    const out: { country: Node; regions: { region: Node; cities: Node[] }[] }[] = []
    for (const c of countries) {
      const inC = matching.filter((h) => (h.country ?? 'United Kingdom') === c)
      if (!inC.length) continue
      const regs = [...new Set(inC.map((h) => h.region))].sort((a, b) => inC.filter((h) => h.region === b).length - inC.filter((h) => h.region === a).length)
      out.push({
        country: { key: c, label: c, hs: inC },
        regions: regs.map((r) => {
          const inR = inC.filter((h) => h.region === r)
          const cities = [...new Set(inR.map(cityOf))].sort()
          return { region: { key: `${c}|${r}`, label: r, hs: inR }, cities: cities.map((ct) => ({ key: `${c}|${r}|${ct}`, label: ct, hs: inR.filter((h) => cityOf(h) === ct) })) }
        }),
      })
    }
    return out
  }, [matching])

  const stateOf = (hs: EstateHotel[]) => { const n = hs.filter((h) => chosen.has(h.name)).length; return n === 0 ? 'none' : n === hs.length ? 'all' : 'some' }
  const flipMany = (hs: EstateHotel[]) => {
    const names = new Set(hs.map((h) => h.name))
    onChange(stateOf(hs) === 'all' ? sel.filter((n) => !names.has(n)) : [...new Set([...sel, ...names])])
  }
  const isOpen = (k: string) => forceOpen || open.has(k)
  const flipOpen = (k: string) => setOpen((o) => { const n = new Set(o); n.has(k) ? n.delete(k) : n.add(k); return n })
  const toggleIn = (arr: string[], v: string, up: (a: string[]) => void) => up(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])

  const chevron = (k: string) => (isOpen(k) ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />)
  const row = (node: Node, indent: string, strong: boolean) => (
    <div className={cx('flex items-center gap-2 py-1.5 pr-3 hover:bg-gray-50', indent)}>
      <button aria-label={isOpen(node.key) ? `Collapse ${node.label}` : `Expand ${node.label}`} onClick={() => flipOpen(node.key)} className="flex size-5 flex-none cursor-pointer items-center justify-center text-gray-500">{chevron(node.key)}</button>
      <Tri state={stateOf(node.hs)} onChange={() => flipMany(node.hs)} label={`Select ${node.label}`} />
      <button onClick={() => flipOpen(node.key)} className={cx('min-w-0 flex-1 cursor-pointer truncate text-left text-sm', strong ? 'font-semibold text-gray-900' : 'text-gray-800')}>{node.label}</button>
      <span className="text-xs text-gray-500 tabular">{stateOf(node.hs) === 'none' ? node.hs.length : `${node.hs.filter((h) => chosen.has(h.name)).length} of ${node.hs.length}`}</span>
    </div>
  )

  const selectedHotels = pool.filter((h) => chosen.has(h.name))
  const allMatchingChosen = matching.length > 0 && matching.every((h) => chosen.has(h.name))

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Choose hotels">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default bg-scrim/25" />
      <div className="relative flex h-full w-full max-w-[560px] flex-col bg-surface shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 pt-5 pb-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-gray-900">Choose hotels</h2>
            <p className="mt-0.5 text-[13px] text-gray-600">Tick a region or city to include every hotel in it, or search and filter to find a specific set.</p>
          </div>
          <button aria-label="Close" onClick={onClose} className="flex size-8 flex-none cursor-pointer items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"><X className="size-5" /></button>
        </div>

        <div className="space-y-3 border-b border-gray-100 px-5 py-4">
          <label className="flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-surface px-2.5 text-gray-400 focus-within:border-brand-400">
            <Search className="size-4 flex-none" />
            <input autoFocus aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search any hotel, city or region" className="min-w-0 flex-1 bg-transparent text-[13px] text-gray-900 outline-none placeholder:text-gray-400" />
            {q && <button aria-label="Clear search" onClick={() => setQ('')} className="cursor-pointer text-gray-400 hover:text-gray-700"><X className="size-4" /></button>}
          </label>
          {applied.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {applied.map((f) => <span key={f.v} className="inline-flex h-7 items-center gap-1 rounded-full bg-brand-50 pr-1 pl-2.5 text-xs font-medium text-brand-700">{f.v}<button aria-label={`Remove ${f.v} filter`} onClick={f.remove} className="flex size-4 cursor-pointer items-center justify-center rounded-full hover:bg-brand-100"><X className="size-3" /></button></span>)}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-1.5"><span className="text-xs text-gray-500">Performance</span>{['Behind plan', 'On plan', 'Ahead of plan'].map((s) => <Pill key={s} on={stats.includes(s)} onClick={() => toggleIn(stats, s, setStats)}>{s}</Pill>)}</div>
            <div className="flex flex-wrap items-center gap-1.5"><span className="text-xs text-gray-500">Strategy</span>{(['RV', 'VR', 'V'] as const).map((s) => <Pill key={s} on={tiers.includes(s)} onClick={() => toggleIn(tiers, s, setTiers)}>{strategyLabel(s)}</Pill>)}</div>
          </div>
        </div>

        <div className="flex items-center gap-4 border-b border-gray-100 px-5">
          {([['choose', `Choose${narrowed ? ` · ${matching.length}` : ''}`], ['selected', `Selected · ${sel.length}`]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={cx('-mb-px h-10 cursor-pointer border-b-2 text-[13px] font-medium', tab === k ? 'border-brand-600 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800')}>{l}</button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          {tab === 'choose' ? (
            <>
              {narrowed && matching.length > 0 && (
                <div className="mx-5 my-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-brand-50 px-3 py-2 text-[13px] text-brand-900">
                  <span><b className="font-semibold">{matching.length}</b> {matching.length === 1 ? 'hotel matches' : 'hotels match'}</span>
                  <button onClick={() => flipMany(matching)} className="cursor-pointer font-semibold underline">{allMatchingChosen ? `Remove all ${matching.length}` : `Select all ${matching.length}`}</button>
                </div>
              )}
              {tree.length === 0 && <div className="px-5 py-10 text-center text-sm text-gray-500">No hotels match. Try a different search or clear a filter.</div>}
              {tree.map(({ country, regions }) => (
                <div key={country.key}>
                  <button onClick={() => flipOpen(country.key)} className="flex w-full cursor-pointer items-center gap-2 bg-gray-50 px-5 py-1.5 text-left">
                    <span className="text-gray-500">{chevron(country.key)}</span>
                    <span className="eyebrow flex-1">{country.label}</span>
                    <span className="text-xs text-gray-500 tabular">{country.hs.length} hotels</span>
                  </button>
                  {isOpen(country.key) && regions.map(({ region, cities }) => (
                    <div key={region.key}>
                      {row(region, 'pl-4', true)}
                      {isOpen(region.key) && cities.map((city) => (
                        <div key={city.key}>
                          {row(city, 'pl-12', false)}
                          {isOpen(city.key) && city.hs.map((h) => (
                            <label key={h.name} className="flex cursor-pointer items-center gap-2 py-1.5 pr-3 pl-[76px] hover:bg-gray-50">
                              <input type="checkbox" checked={chosen.has(h.name)} onChange={() => onChange(chosen.has(h.name) ? sel.filter((n) => n !== h.name) : [...sel, h.name])} className="size-4 flex-none cursor-pointer rounded border-gray-300 accent-[var(--color-brand-600)]" />
                              <span className="min-w-0 flex-1 truncate text-[13px] text-gray-800">{h.name}</span>
                              <span className={cx('text-xs font-semibold tabular', gapCls(h.gap))}>{gapText(h.gap)}</span>
                            </label>
                          ))}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </>
          ) : selectedHotels.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-gray-500">Nothing selected yet.</div>
          ) : (
            byRegion(selectedHotels).map(([r, n]) => (
              <div key={r}>
                <div className="flex items-center justify-between bg-gray-50 px-5 py-1.5"><span className="eyebrow">{r} · {n}</span><button onClick={() => onChange(sel.filter((x) => !selectedHotels.some((h) => h.name === x && h.region === r)))} className="cursor-pointer text-xs font-medium text-brand-700 hover:underline">Remove all</button></div>
                {selectedHotels.filter((h) => h.region === r).map((h) => (
                  <div key={h.name} className="flex items-center gap-2 py-1.5 pr-3 pl-5 hover:bg-gray-50">
                    <span className="min-w-0 flex-1 truncate text-[13px] text-gray-800">{h.name}</span>
                    <span className={cx('text-xs font-semibold tabular', gapCls(h.gap))}>{gapText(h.gap)}</span>
                    <button aria-label={`Remove ${h.name}`} onClick={() => onChange(sel.filter((x) => x !== h.name))} className="flex size-6 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"><X className="size-4" /></button>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-gray-100 px-5 py-4">
          <div className="text-sm text-gray-700"><b className="font-semibold text-gray-900 tabular">{sel.length}</b> {sel.length === 1 ? 'hotel' : 'hotels'} selected{sel.length > 0 && <button onClick={() => onChange([])} className="ml-3 cursor-pointer text-[13px] font-medium text-brand-700 hover:underline">Clear</button>}</div>
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    </div>
  )
}
