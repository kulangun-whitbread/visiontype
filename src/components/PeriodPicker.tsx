import { useEffect, useRef, useState } from 'react'
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Minus } from 'lucide-react'
import { cx } from './ui'
import { useMenu } from './useMenu'
import { MONTHS, seasonGroups, type SeasonGroup } from '../seasons'
import {
  PERIOD_YEARS,
  encodeSeasons,
  encodeWeeks,
  financialWeeks,
  monthStartsInPast,
  parsePeriod,
  periodRange,
  periodTrigger,
  quarterStartsInPast,
  wholeYearDisabled,
} from '../period'

const TABS = [
  ['calendar', 'Calendar'],
  ['range', 'Date range'],
  ['season', 'Season'],
  ['week', 'Financial week'],
] as const

type Tab = (typeof TABS)[number][0]

const COLUMNS = [
  { q: 1 as const, months: [0, 1, 2] },
  { q: 2 as const, months: [3, 4, 5] },
  { q: 3 as const, months: [6, 7, 8] },
  { q: 4 as const, months: [9, 10, 11] },
]

export default function PeriodPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { open, setOpen, wrap, trigger } = useMenu()
  const [tab, setTab] = useState<Tab>('calendar')
  const [year, setYear] = useState(2027)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [pos, setPos] = useState({ top: 0, left: 0, width: 360 })
  const panelRef = useRef<HTMLDivElement>(null)
  const sel = parsePeriod(value)
  const range = periodRange(value)
  const label = periodTrigger(value)
  const seasonIds = sel.kind === 'seasons' ? sel.ids : []
  const weekIds = sel.kind === 'weeks' ? sel.ids : []
  const rangeInvalid = !!from && !!to && to < from

  const place = () => {
    const node = trigger.current
    if (!node) return
    const r = node.getBoundingClientRect()
    const width = Math.max(r.width, 360)
    const left = Math.min(r.left, window.innerWidth - width - 8)
    const panel = panelRef.current?.offsetHeight ?? 420
    const below = window.innerHeight - r.bottom - 8
    const top = below >= panel || r.top < panel ? r.bottom + 6 : Math.max(8, r.top - panel - 6)
    setPos({ top, left: Math.max(8, left), width })
  }

  useEffect(() => {
    if (!open) return
    place()
    const onScroll = () => place()
    window.addEventListener('resize', onScroll)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [open, tab])

  const commitRange = (nextFrom: string, nextTo: string) => {
    if (nextFrom && nextTo && nextFrom <= nextTo) onChange(`custom:${nextFrom}:${nextTo}`)
  }

  const clear = () => {
    setFrom('')
    setTo('')
    onChange('')
  }

  return (
    <div ref={wrap} className="relative">
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-surface px-2.5 text-left text-[13px] text-gray-900 hover:border-gray-300">
        <Calendar className="size-4 flex-none text-gray-500" />
        <span className="min-w-0 flex-1 truncate">
          <span className={cx('font-medium', sel.kind === 'none' && 'text-gray-500')}>{label.name}</span>
          {label.dates && <span className="ml-1.5 text-gray-500">{label.dates}</span>}
        </span>
        <ChevronDown className={cx('size-4 flex-none text-gray-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div ref={panelRef} role="dialog" aria-label="Planning period" style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width, zIndex: 40 }} className="rounded-xl border border-gray-200 bg-surface shadow-lg">
          <div className="flex flex-wrap items-center gap-1 border-b border-gray-100 p-2">
            {TABS.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={cx('h-8 max-w-full min-w-0 cursor-pointer truncate rounded-lg border px-2.5 text-[13px] font-medium', tab === id ? 'border-gray-200 bg-gray-100 text-gray-900' : 'border-gray-200 bg-surface text-gray-800 hover:bg-gray-50')}>{label}</button>
            ))}
          </div>
          <div className="border-b border-gray-100 bg-gray-50 px-3 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <div aria-live="polite">
                <div className="eyebrow">Currently selected</div>
                <div className={cx('mt-0.5 text-[13px] font-medium', range ? 'text-gray-900' : 'text-gray-400')}>{range || 'None'}</div>
              </div>
              <button type="button" disabled={!value} onClick={clear} className="h-8 cursor-pointer rounded-lg border border-gray-300 bg-surface px-3 text-[13px] font-medium text-gray-800 hover:border-gray-400 disabled:cursor-not-allowed disabled:opacity-40">Clear</button>
            </div>
          </div>
          <div className={cx('h-[268px]', tab === 'calendar' ? 'overflow-hidden' : 'overflow-y-auto')}>
            {tab === 'calendar' && (
              <div className="px-3 py-3">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label="Previous year" disabled={year <= PERIOD_YEARS[0]} onClick={() => setYear(year - 1)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-gray-200 text-gray-700 hover:border-gray-300 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="size-4" /></button>
                    <div className="w-14 text-center text-[15px] font-semibold text-gray-900">{year}</div>
                    <button type="button" aria-label="Next year" disabled={year >= PERIOD_YEARS[PERIOD_YEARS.length - 1]} onClick={() => setYear(year + 1)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-gray-200 text-gray-700 hover:border-gray-300 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="size-4" /></button>
                  </div>
                  <button type="button" disabled={wholeYearDisabled(year)} aria-pressed={sel.kind === 'year' && sel.year === year} onClick={() => onChange(String(year))} className={cx('h-8 cursor-pointer rounded-lg border px-3 text-[13px] font-medium', sel.kind === 'year' && sel.year === year ? 'border-gray-900 bg-gray-50 text-gray-900' : 'border-gray-200 text-gray-800 hover:border-gray-300', wholeYearDisabled(year) && 'cursor-not-allowed opacity-40')}>Whole year</button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {COLUMNS.map((col) => {
                    const past = quarterStartsInPast(year, col.q)
                    const selected = sel.kind === 'quarter' && sel.year === year && sel.quarter === col.q
                    return (
                      <div key={col.q} className="flex flex-col gap-2">
                        <button type="button" disabled={past} aria-pressed={selected} onClick={() => onChange(`Q${col.q} ${year}`)} className={cx('h-9 cursor-pointer rounded-lg bg-gray-100 text-[13px] font-semibold text-gray-900', selected && 'ring-1 ring-gray-900', past && 'cursor-not-allowed opacity-40')}>Q{col.q}</button>
                        {col.months.map((month) => {
                          const monthPast = monthStartsInPast(year, month)
                          const on = sel.kind === 'month' && sel.year === year && sel.month === month
                          return (
                            <button key={month} type="button" disabled={monthPast} aria-pressed={on} onClick={() => onChange(`${MONTHS[month]} ${year}`)} className={cx('h-9 cursor-pointer rounded-lg border text-[13px] font-medium', on ? 'border-gray-900 bg-gray-50 text-gray-900' : 'border-gray-200 text-gray-800 hover:border-gray-300', monthPast && 'cursor-not-allowed border-gray-100 text-gray-400 opacity-40 hover:border-gray-100')}>{MONTHS[month]}</button>
                          )
                        })}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
            {tab === 'range' && (
              <div className="px-3 py-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5 text-[13px] text-gray-700">
                    From
                    <input type="date" aria-label="From" value={from} onChange={(e) => { setFrom(e.target.value); commitRange(e.target.value, to) }} className="h-9 rounded-lg border border-gray-200 bg-surface px-2 text-[13px] text-gray-900" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-[13px] text-gray-700">
                    To
                    <input type="date" aria-label="To" value={to} onChange={(e) => { setTo(e.target.value); commitRange(from, e.target.value) }} className="h-9 rounded-lg border border-gray-200 bg-surface px-2 text-[13px] text-gray-900" />
                  </label>
                </div>
                {rangeInvalid && <p className="mt-2 text-[13px] text-red-600">The end date must be on or after the start date.</p>}
              </div>
            )}
            {tab === 'season' && <SeasonList ids={seasonIds} onChange={(ids) => onChange(encodeSeasons(ids))} />}
            {tab === 'week' && <WeekList ids={weekIds} onChange={(ids) => onChange(encodeWeeks(ids))} />}
          </div>
        </div>
      )}
    </div>
  )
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

function Tag({ label }: { label: string }) {
  return <span className="rounded-full border border-brand-200 px-2 py-0.5 text-[11px] font-medium text-brand-700">{label}</span>
}

function SeasonList({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const picked = new Set(ids)
  const toggle = (id: string) => onChange(picked.has(id) ? ids.filter((x) => x !== id) : [...ids, id])
  const toggleGroup = (group: SeasonGroup) => {
    const groupIds = group.items.map((s) => s.id)
    const all = groupIds.every((id) => picked.has(id))
    onChange(all ? ids.filter((id) => !groupIds.includes(id)) : [...new Set([...ids, ...groupIds])])
  }
  return (
    <div>
      {seasonGroups.map((group) => {
        const groupIds = group.items.map((s) => s.id)
        const n = groupIds.filter((id) => picked.has(id)).length
        const state = n === 0 ? 'off' : n === groupIds.length ? 'on' : 'some'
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
                {item.badge && <span className="ml-auto"><Tag label={item.badge} /></span>}
              </button>
            ))}
          </div>
        )
      })}
    </div>
  )
}

function WeekList({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const picked = new Set(ids)
  const years = [...new Set(financialWeeks.map((w) => w.fy))]
  const toggle = (id: string) => onChange(picked.has(id) ? ids.filter((x) => x !== id) : [...ids, id])
  const toggleMonth = (monthIds: string[]) => {
    const all = monthIds.every((id) => picked.has(id))
    onChange(all ? ids.filter((id) => !monthIds.includes(id)) : [...new Set([...ids, ...monthIds])])
  }
  return (
    <div>
      {years.map((fy) => {
        const weeks = financialWeeks.filter((w) => w.fy === fy)
        const months = [...new Set(weeks.map((w) => w.month))]
        return (
          <div key={fy}>
            <div className="eyebrow px-3 pt-3 pb-1">Financial year {fy}</div>
            {months.map((month) => {
              const items = weeks.filter((w) => w.month === month)
              const monthIds = items.map((w) => w.id)
              const n = monthIds.filter((id) => picked.has(id)).length
              const state = n === 0 ? 'off' : n === monthIds.length ? 'on' : 'some'
              return (
                <div key={month}>
                  <button type="button" role="checkbox" aria-checked={state === 'some' ? 'mixed' : state === 'on'} onClick={() => toggleMonth(monthIds)} className="flex w-full cursor-pointer items-center gap-3 bg-gray-50 px-3 py-2.5 text-left">
                    <CheckBox state={state} />
                    <span className="font-semibold text-gray-900">{month}</span>
                    <span className="ml-auto text-xs text-gray-500">{items.length} {items.length === 1 ? 'week' : 'weeks'}</span>
                  </button>
                  {items.map((item) => (
                    <button key={item.id} type="button" role="checkbox" aria-checked={picked.has(item.id)} onClick={() => toggle(item.id)} className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 pl-8 text-left hover:bg-gray-50">
                      <CheckBox state={picked.has(item.id) ? 'on' : 'off'} />
                      <span className="w-[4.5rem] font-semibold text-gray-900">Week {item.fw}</span>
                      <span className="text-sm text-gray-500">{item.range}</span>
                      {item.badge && <span className="ml-auto"><Tag label={item.badge} /></span>}
                    </button>
                  ))}
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
