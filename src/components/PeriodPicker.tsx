import { useEffect, useRef, useState } from 'react'
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Minus } from 'lucide-react'
import { cx } from './ui'
import { useMenu } from './useMenu'
import { MONTHS, seasonGroups, type SeasonGroup, type SeasonItem } from '../seasons'
import {
  PERIOD_MAX,
  PERIOD_YEARS,
  TODAY,
  encodeSeasons,
  encodeWeeks,
  monthBounds,
  parsePeriod,
  periodRange,
  periodTrigger,
  periodValue,
  quarterBounds,
  tradingWeeks,
} from '../period'

const TABS = [
  ['months', 'Months'],
  ['dates', 'Dates'],
  ['seasons', 'Seasons'],
  ['weeks', 'Trading Weeks'],
] as const

type Tab = (typeof TABS)[number][0]

const COLUMNS = [
  { q: 1 as const, months: [0, 1, 2] },
  { q: 2 as const, months: [3, 4, 5] },
  { q: 3 as const, months: [6, 7, 8] },
  { q: 4 as const, months: [9, 10, 11] },
]

const chosen = 'border-brand-600 bg-brand-600 text-white'
const outlined = 'border border-gray-200 bg-surface text-gray-800 hover:border-gray-300'

function outside(start: string, end: string, min: string | null, max: string | null) {
  if (min && end < min) return true
  if (max && start > max) return true
  return false
}

export default function PeriodPicker({ value, onChange, embedded, minDate, maxDate }: { value: string; onChange: (value: string) => void; embedded?: boolean; minDate?: string | null; maxDate?: string | null }) {
  const { open, setOpen, wrap, trigger } = useMenu()
  const [tab, setTab] = useState<Tab>('months')
  const [year, setYear] = useState(2027)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [pos, setPos] = useState({ top: 0, left: 0, width: 360 })
  const panelRef = useRef<HTMLDivElement>(null)
  const min = minDate === undefined ? TODAY : minDate
  const max = maxDate === undefined ? PERIOD_MAX : maxDate
  const sel = parsePeriod(value)
  const range = periodRange(value)
  const label = periodTrigger(value)
  const resolved = periodValue(value)
  const shown = sel.kind === 'weeks' ? (resolved?.label ?? '') : range
  const seasonIds = sel.kind === 'seasons' ? sel.ids : []
  const weekIds = sel.kind === 'weeks' ? sel.ids : []
  const rangeInvalid = !!from && !!to && to < from
  const dateAllowed = (iso: string) => !!iso && (!min || iso >= min) && (!max || iso <= max)

  const place = () => {
    const node = trigger.current
    if (!node) return
    const r = node.getBoundingClientRect()
    const width = Math.max(r.width, 440)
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
    if (dateAllowed(nextFrom) && dateAllowed(nextTo) && nextFrom <= nextTo) onChange(`custom:${nextFrom}:${nextTo}`)
  }

  const clear = () => {
    setFrom('')
    setTo('')
    onChange('')
  }

  const panel = (
    <>
      <PeriodTabs tab={tab} setTab={setTab} />
      <div className="mt-3 rounded-lg bg-gray-50 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div aria-live="polite" className="min-w-0">
            <div className="text-[11px] font-semibold tracking-[0.08em] text-gray-500 uppercase">Currently selected</div>
            <div className={cx('mt-0.5 text-sm font-medium', shown ? 'text-gray-900' : 'text-gray-400')}>{shown || 'None'}</div>
          </div>
          <button type="button" disabled={!value} onClick={clear} className="cursor-pointer text-[13px] font-medium text-brand-700 hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline">Clear</button>
        </div>
      </div>
      <div className={cx(embedded ? 'min-h-0 flex-1 overflow-y-auto' : 'h-[268px]', !embedded && (tab === 'months' ? 'overflow-hidden' : 'overflow-y-auto'))}>
        {tab === 'months' && (
          <div className="py-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button type="button" aria-label="Previous year" disabled={year <= PERIOD_YEARS[0]} onClick={() => setYear(year - 1)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"><ChevronLeft className="size-4" /></button>
                <div className="w-14 text-center text-[15px] font-semibold text-gray-900">{year}</div>
                <button type="button" aria-label="Next year" disabled={year >= PERIOD_YEARS[PERIOD_YEARS.length - 1]} onClick={() => setYear(year + 1)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"><ChevronRight className="size-4" /></button>
              </div>
              <button type="button" disabled={outside(`${year}-01-01`, `${year}-12-31`, min, max)} aria-pressed={sel.kind === 'year' && sel.year === year} onClick={() => onChange(String(year))} className={cx('h-8 cursor-pointer rounded-lg px-3 text-[13px] font-medium', sel.kind === 'year' && sel.year === year ? chosen : outlined, outside(`${year}-01-01`, `${year}-12-31`, min, max) && 'cursor-not-allowed opacity-40 hover:border-gray-200')}>Whole year</button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {COLUMNS.map((col) => {
                const span = quarterBounds(year, col.q)
                const past = outside(span.start, span.end, min, max)
                const selected = sel.kind === 'quarter' && sel.year === year && sel.quarter === col.q
                return (
                  <div key={col.q} className="flex flex-col gap-2">
                    <button type="button" disabled={past} aria-pressed={selected} onClick={() => onChange(`Q${col.q} ${year}`)} className={cx('h-9 cursor-pointer rounded-lg text-[13px] font-semibold', selected ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-900', past && 'cursor-not-allowed opacity-40')}>Q{col.q}</button>
                    {col.months.map((month) => {
                      const bounds = monthBounds(year, month)
                      const monthPast = outside(bounds.start, bounds.end, min, max)
                      const on = sel.kind === 'month' && sel.year === year && sel.month === month
                      return (
                        <button key={month} type="button" disabled={monthPast} aria-pressed={on} onClick={() => onChange(`${MONTHS[month]} ${year}`)} className={cx('h-9 cursor-pointer rounded-lg text-[13px] font-medium', on ? chosen : outlined, monthPast && 'cursor-not-allowed border-gray-100 text-gray-400 opacity-40 hover:border-gray-100')}>{MONTHS[month]}</button>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        )}
        {tab === 'dates' && (
          <div className="px-3 py-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] text-gray-700">
                From
                <input type="date" aria-label="From" min={min ?? undefined} max={max ?? undefined} value={from} onChange={(e) => { setFrom(e.target.value); commitRange(e.target.value, to) }} className="h-9 rounded-lg border border-gray-200 bg-surface px-2 text-[13px] text-gray-900" />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-gray-700">
                To
                <input type="date" aria-label="To" min={min ?? undefined} max={max ?? undefined} value={to} onChange={(e) => { setTo(e.target.value); commitRange(from, e.target.value) }} className="h-9 rounded-lg border border-gray-200 bg-surface px-2 text-[13px] text-gray-900" />
              </label>
            </div>
            {rangeInvalid && <p className="mt-2 text-[13px] text-red-600">The end date must be on or after the start date.</p>}
          </div>
        )}
        {tab === 'seasons' && <SeasonList ids={seasonIds} min={min} max={max} onChange={(ids) => onChange(encodeSeasons(ids))} />}
        {tab === 'weeks' && <WeekList ids={weekIds} min={min} max={max} onChange={(ids) => onChange(encodeWeeks(ids))} />}
      </div>
    </>
  )

  if (embedded) {
    return <div className="mt-3 flex min-h-0 flex-1 flex-col">{panel}</div>
  }

  return (
    <div ref={wrap} className="relative">
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label="Planning period" onClick={() => setOpen(!open)} className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-surface px-2.5 text-left text-[13px] text-gray-900 hover:border-gray-300">
        <Calendar className="size-4 flex-none text-gray-500" />
        <span className="min-w-0 flex-1 truncate">
          <span className={cx('font-medium', sel.kind === 'none' && 'text-gray-500')}>{label.name}</span>
          {label.dates && <span className="ml-1.5 text-gray-500">{label.dates}</span>}
        </span>
        <ChevronDown className={cx('size-4 flex-none text-gray-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div ref={panelRef} role="dialog" aria-label="Planning period" style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width, zIndex: 40 }} className="rounded-xl border border-gray-200 bg-surface p-3 shadow-lg">
          {panel}
        </div>
      )}
    </div>
  )
}

function PeriodTabs({ tab, setTab }: { tab: Tab; setTab: (tab: Tab) => void }) {
  return (
    <div className="flex overflow-hidden rounded-xl border border-gray-200">
      {TABS.map(([id, name], i) => (
        <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={cx('h-9 min-w-0 flex-[1_1_auto] cursor-pointer px-3.5 text-[13px] font-medium whitespace-nowrap', i > 0 && 'border-l-[0.5px] border-gray-200', tab === id ? 'bg-brand-50 text-brand-700' : 'bg-surface text-gray-700 hover:bg-gray-50')}>{name}</button>
      ))}
    </div>
  )
}

function CheckBox({ state, inverted }: { state: 'on' | 'off' | 'some'; inverted?: boolean }) {
  const on = state !== 'off'
  return (
    <span className={cx('flex size-4 flex-none items-center justify-center rounded-[4px] border', inverted ? 'border-white bg-white text-brand-600' : on ? 'border-brand-600 bg-brand-600 text-white' : 'border-gray-300 bg-surface')}>
      {state === 'on' && <Check className="size-3" strokeWidth={3} />}
      {state === 'some' && <Minus className="size-3" strokeWidth={3} />}
    </span>
  )
}

function Tag({ label, on }: { label: string; on?: boolean }) {
  return <span className={cx('rounded-full border px-2 py-0.5 text-[11px] font-medium', on ? 'border-white/70 text-white' : 'border-brand-200 text-brand-700')}>{label}</span>
}

function SeasonList({ ids, min, max, onChange }: { ids: string[]; min: string | null; max: string | null; onChange: (ids: string[]) => void }) {
  const picked = new Set(ids)
  const open = (item: SeasonItem) => !outside(item.start, item.end, min, max)
  const toggle = (id: string) => onChange(picked.has(id) ? ids.filter((x) => x !== id) : [...ids, id])
  const toggleGroup = (group: SeasonGroup) => {
    const groupIds = group.items.filter(open).map((s) => s.id)
    const all = groupIds.length > 0 && groupIds.every((id) => picked.has(id))
    onChange(all ? ids.filter((id) => !groupIds.includes(id)) : [...new Set([...ids, ...groupIds])])
  }
  return (
    <div>
      {seasonGroups.map((group) => {
        const enabled = group.items.filter(open).map((s) => s.id)
        const n = enabled.filter((id) => picked.has(id)).length
        const state = n === 0 ? 'off' : enabled.length > 0 && n === enabled.length ? 'on' : 'some'
        return (
          <div key={group.id}>
            <button type="button" role="checkbox" aria-checked={state === 'some' ? 'mixed' : state === 'on'} disabled={enabled.length === 0} onClick={() => toggleGroup(group)} className="flex w-full cursor-pointer items-center gap-3 bg-gray-50 px-3 py-2.5 text-left disabled:cursor-not-allowed disabled:opacity-40">
              <CheckBox state={state} />
              <span className="font-semibold text-gray-900">{group.label}</span>
              <span className="ml-auto text-xs text-gray-500">{group.items.length} {group.items.length === 1 ? 'season' : 'seasons'}</span>
            </button>
            {group.items.map((item) => {
              const on = picked.has(item.id)
              const shut = !open(item)
              return (
              <button key={item.id} type="button" role="checkbox" aria-checked={on} disabled={shut} onClick={() => toggle(item.id)} className={cx('mx-2 my-1 flex w-[calc(100%-1rem)] cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-left', on ? chosen : 'border-gray-200 bg-surface hover:border-gray-300', shut && 'cursor-not-allowed opacity-40 hover:border-gray-200')}>
                <CheckBox state={on ? 'on' : 'off'} inverted={on} />
                <span className="w-14 font-semibold">{item.code}</span>
                <span className={cx('text-sm', on ? 'text-white/80' : 'text-gray-500')}>{item.range}</span>
                {item.badge && <span className="ml-auto"><Tag label={item.badge} on={on} /></span>}
              </button>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

function WeekList({ ids, min, max, onChange }: { ids: string[]; min: string | null; max: string | null; onChange: (ids: string[]) => void }) {
  const picked = new Set(ids)
  const visible = tradingWeeks.filter((w) => !outside(w.start, w.end, min, max))
  const years = [...new Set(visible.map((w) => w.year))]
  const toggle = (id: string) => onChange(picked.has(id) ? ids.filter((x) => x !== id) : [...ids, id])
  const toggleMonth = (monthIds: string[]) => {
    const all = monthIds.every((id) => picked.has(id))
    onChange(all ? ids.filter((id) => !monthIds.includes(id)) : [...new Set([...ids, ...monthIds])])
  }
  return (
    <div>
      {years.map((fy) => {
        const weeks = visible.filter((w) => w.year === fy)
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
                  {items.map((item) => {
                    const on = picked.has(item.id)
                    return (
                    <button key={item.id} type="button" role="checkbox" aria-checked={on} aria-label={`Trading Week ${item.week}, ${item.range}`} onClick={() => toggle(item.id)} className={cx('mx-2 my-1 flex w-[calc(100%-1rem)] cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-left', on ? chosen : 'border-gray-200 bg-surface hover:border-gray-300')}>
                      <CheckBox state={on ? 'on' : 'off'} inverted={on} />
                      <span className="w-14 font-bold">TW {item.week}</span>
                      <span className={cx('text-sm', on ? 'text-white/80' : 'text-gray-500')}>{item.range}</span>
                      {item.badge && <span className="ml-auto"><Tag label={item.badge} on={on} /></span>}
                    </button>
                    )
                  })}
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
