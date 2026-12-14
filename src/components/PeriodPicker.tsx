import { useEffect, useState } from 'react'
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Minus } from 'lucide-react'
import { cx } from './ui'
import { useMenu } from './useMenu'
import { MONTHS, seasonGroups, type SeasonBadge, type SeasonGroup } from '../seasons'
import { PERIOD_YEARS, encodeSeasons, isMonthPast, isQuarterPast, isYearPast, parsePeriod, periodRange, periodTrigger, TODAY } from '../period'

const TABS = [
  { id: 'calendar', label: 'Calendar' },
  { id: 'season', label: 'By season' },
  { id: 'quarter', label: 'By quarter' },
  { id: 'custom', label: 'Custom' },
] as const

type Tab = (typeof TABS)[number]['id']

const QUARTERS: { q: 1 | 2 | 3 | 4; range: string }[] = [
  { q: 1, range: 'Jan – Mar' },
  { q: 2, range: 'Apr – Jun' },
  { q: 3, range: 'Jul – Sep' },
  { q: 4, range: 'Oct – Dec' },
]

const NEXT_FROM = TODAY
const NEXT_TO = '2027-01-10'

export default function PeriodPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { open, setOpen, wrap, trigger } = useMenu()
  const [tab, setTab] = useState<Tab>('calendar')
  const [place, setPlace] = useState({ top: 8, left: 0, width: 320, maxH: 480 })
  useEffect(() => {
    if (!open) return
    const placeIt = () => {
      const r = trigger.current?.getBoundingClientRect()
      if (!r) return
      const gap = 8
      const below = window.innerHeight - r.bottom - gap
      const above = r.top - gap
      const up = below < 240 && above > below
      const width = Math.max(r.width, 300)
      let maxH = Math.min(520, up ? above : below)
      let top = up ? r.top - gap - maxH : r.bottom + gap
      if (top < gap) {
        maxH -= gap - top
        top = gap
      }
      setPlace({ top, left: Math.max(gap, Math.min(r.left, window.innerWidth - width - gap)), width, maxH })
    }
    placeIt()
    window.addEventListener('resize', placeIt)
    window.addEventListener('scroll', placeIt, true)
    return () => { window.removeEventListener('resize', placeIt); window.removeEventListener('scroll', placeIt, true) }
  }, [open, trigger])
  const sel = parsePeriod(value)
  const initialYear = sel.kind === 'month' || sel.kind === 'quarter' || sel.kind === 'year' ? sel.year : 2027
  const [year, setYear] = useState(PERIOD_YEARS.includes(initialYear) ? initialYear : 2027)
  const [draftFrom, setDraftFrom] = useState('')
  const [draftTo, setDraftTo] = useState('')
  const triggerCopy = periodTrigger(value)
  const range = periodRange(value)
  const has = sel.kind !== 'none'
  const seasonIds = sel.kind === 'seasons' ? sel.ids : []

  const from = sel.kind === 'range' ? sel.from : sel.kind === 'next28' ? NEXT_FROM : draftFrom
  const to = sel.kind === 'range' ? sel.to : sel.kind === 'next28' ? NEXT_TO : draftTo

  const clear = () => {
    setDraftFrom('')
    setDraftTo('')
    onChange('')
  }

  const commitRange = (start: string, end: string) => {
    if (!start || !end) return
    const a = start <= end ? start : end
    const b = start <= end ? end : start
    onChange(`custom:${a}:${b}`)
  }

  return (
    <div ref={wrap}>
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label="Planning period" title={triggerCopy.dates ? `${triggerCopy.name}, ${triggerCopy.dates}` : triggerCopy.name} onClick={() => setOpen(!open)} className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-surface px-2.5 text-left text-[13px] hover:border-gray-300">
        <Calendar className="size-4 flex-none text-gray-700" />
        <span className="min-w-0 flex-1 truncate">
          <span className="font-medium text-gray-900">{triggerCopy.name}</span>
          {triggerCopy.dates && <span className="ml-1.5 font-normal text-gray-500"> {triggerCopy.dates}</span>}
        </span>
        <ChevronDown className={cx('size-4 flex-none text-gray-500 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div role="dialog" aria-label="Planning period" className="z-40 flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-surface shadow-lg" style={{ position: 'fixed', top: place.top, left: place.left, width: place.width, maxHeight: place.maxH }}>
          <div role="tablist" aria-label="How to choose the period" className="grid grid-cols-4 gap-1 p-2">
            {TABS.map((item) => (
              <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)} className={cx('h-8 cursor-pointer rounded-lg px-1 text-[12px] font-medium whitespace-nowrap', tab === item.id ? 'bg-gray-100 text-gray-900' : 'border border-gray-200 bg-surface text-gray-800 hover:bg-gray-50')}>{item.label}</button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 bg-gray-100 px-3 py-2.5">
            <div className="min-w-0" aria-live="polite">
              <div className="eyebrow">Currently selected</div>
              <div className={cx('truncate text-[13px] font-medium', has ? 'text-gray-900' : 'text-gray-400')}>{has ? range : 'None'}</div>
            </div>
            <button type="button" onClick={clear} disabled={!has} className="h-8 flex-none cursor-pointer rounded-lg border border-gray-300 bg-surface px-3 text-[13px] font-medium text-gray-800 hover:border-gray-400 disabled:cursor-not-allowed disabled:opacity-40">Clear</button>
          </div>
          <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto">
            {tab === 'calendar' && (
              <div className="px-2 py-2">
                <div className="mb-2 flex items-center justify-between">
                  <button type="button" aria-label="Previous year" disabled={year <= PERIOD_YEARS[0]} onClick={() => setYear((y) => y - 1)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="size-4" /></button>
                  <div className="text-[15px] font-semibold text-gray-900">{year}</div>
                  <button type="button" aria-label="Next year" disabled={year >= PERIOD_YEARS[PERIOD_YEARS.length - 1]} onClick={() => setYear((y) => y + 1)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="size-4" /></button>
                </div>
                <div className="grid grid-cols-3 gap-2 pb-1">
                  {MONTHS.map((name, month) => {
                    const past = isMonthPast(year, month)
                    const selected = sel.kind === 'month' && sel.year === year && sel.month === month
                    return (
                      <button key={name} type="button" disabled={past} aria-pressed={selected} onClick={() => onChange(`${name} ${year}`)} className={cx('h-10 cursor-pointer rounded-lg border text-[13px] font-medium', selected ? 'border-gray-900 bg-gray-50 text-gray-900' : 'border-gray-200 text-gray-800 hover:border-gray-300', past && 'cursor-not-allowed border-gray-100 text-gray-300 hover:border-gray-100')}>{name}</button>
                    )
                  })}
                </div>
              </div>
            )}
            {tab === 'quarter' && (
              <div className="flex flex-col gap-4 px-2 py-3">
                {PERIOD_YEARS.map((y) => (
                  <div key={y}>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="text-[15px] font-semibold text-gray-900">{y}</div>
                      <button type="button" disabled={isYearPast(y)} aria-pressed={sel.kind === 'year' && sel.year === y} onClick={() => onChange(String(y))} className={cx('h-8 cursor-pointer rounded-lg border px-3 text-[13px] font-medium', sel.kind === 'year' && sel.year === y ? 'border-gray-900 bg-gray-50 text-gray-900' : 'border-gray-200 text-gray-800 hover:border-gray-300', isYearPast(y) && 'cursor-not-allowed opacity-40')}>Whole year</button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {QUARTERS.map((item) => {
                        const past = isQuarterPast(y, item.q)
                        const selected = sel.kind === 'quarter' && sel.year === y && sel.quarter === item.q
                        return (
                          <button key={item.q} type="button" disabled={past} aria-pressed={selected} onClick={() => onChange(`Q${item.q} ${y}`)} className={cx('cursor-pointer rounded-lg border px-3 py-2 text-left', selected ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-300', past && 'cursor-not-allowed border-gray-100 opacity-40 hover:border-gray-100')}>
                            <div className="text-[13px] font-semibold text-gray-900">Q{item.q}</div>
                            <div className="text-[12px] text-gray-500">{item.range}</div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {tab === 'season' && <SeasonList ids={seasonIds} onChange={(ids) => onChange(encodeSeasons(ids))} />}
            {tab === 'custom' && (
              <div className="flex flex-col gap-3 px-3 py-3">
                <div className="flex items-center gap-2">
                  <input type="date" aria-label="Start date" value={from} onChange={(e) => { setDraftFrom(e.target.value); commitRange(e.target.value, to) }} className="h-9 min-w-0 flex-1 rounded-lg border border-gray-200 bg-surface px-2 text-[13px] text-gray-900" />
                  <span className="text-gray-400" aria-hidden="true">–</span>
                  <input type="date" aria-label="End date" value={to} onChange={(e) => { setDraftTo(e.target.value); commitRange(from, e.target.value) }} className="h-9 min-w-0 flex-1 rounded-lg border border-gray-200 bg-surface px-2 text-[13px] text-gray-900" />
                </div>
                <button type="button" aria-pressed={sel.kind === 'next28'} onClick={() => onChange('Next 28 days')} className={cx('w-fit cursor-pointer rounded-full border px-3 py-1 text-[13px] font-medium', sel.kind === 'next28' ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 text-gray-700 hover:border-gray-300')}>Next 28 days</button>
              </div>
            )}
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

function SeasonBadgePill({ badge }: { badge: SeasonBadge }) {
  return <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-medium', badge === 'Current' ? 'bg-brand-50 text-brand-700' : 'border border-gray-300 text-gray-600')}>{badge}</span>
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
                {item.badge && <span className="ml-auto"><SeasonBadgePill badge={item.badge} /></span>}
              </button>
            ))}
          </div>
        )
      })}
    </div>
  )
}
