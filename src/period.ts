import { hash } from './flow'
import { MONTHS, daySpan, fmtDay, seasonById, seasonGroups, seasonItems, seasonsConsecutive } from './seasons'

/** The prototype's "today", matching the story clock of Monday 14 Dec 2026. */
export const TODAY = '2026-12-14'
const TODAY_YEAR = 2026
const TODAY_MONTH = 11
export const PERIOD_YEARS = [2026, 2027, 2028]
const NEXT28_END = '2027-01-10'

const LEGACY = ['Next 28 days', 'Jan 2027', 'Feb 2027', 'Mar 2027', 'Q1 2027', 'Summer 2027', '2027']

const LEGACY_SLOTS: Record<string, string[]> = {
  'Next 28 days': ['14 Dec – 20 Dec', '21 Dec – 27 Dec', '28 Dec – 3 Jan', '4 Jan – 10 Jan'],
  'Jan 2027': ['1 Jan – 10 Jan', '11 Jan – 17 Jan', '18 Jan – 24 Jan', '25 Jan – 31 Jan'],
  'Feb 2027': ['1 Feb – 7 Feb', '8 Feb – 14 Feb', '15 Feb – 21 Feb', '22 Feb – 28 Feb'],
  'Mar 2027': ['1 Mar – 7 Mar', '8 Mar – 14 Mar', '15 Mar – 21 Mar', '22 Mar – 31 Mar'],
  'Q1 2027': ['Jan', 'Feb', 'Mar'],
  'Summer 2027': ['Jun', 'Jul', 'Aug'],
  '2027': ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
}

export type PeriodSelection =
  | { kind: 'none' }
  | { kind: 'month'; year: number; month: number }
  | { kind: 'quarter'; year: number; quarter: 1 | 2 | 3 | 4 }
  | { kind: 'year'; year: number }
  | { kind: 'next28' }
  | { kind: 'range'; from: string; to: string }
  | { kind: 'seasons'; ids: string[] }
  | { kind: 'named'; label: string }

export function parsePeriod(raw: string): PeriodSelection {
  const value = raw.trim()
  if (!value) return { kind: 'none' }
  if (value === 'Next 28 days') return { kind: 'next28' }
  if (value === 'Summer 2027') return { kind: 'named', label: value }
  const month = value.match(/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})$/)
  if (month) return { kind: 'month', month: MONTHS.indexOf(month[1]), year: Number(month[2]) }
  const quarter = value.match(/^Q([1-4]) (\d{4})$/)
  if (quarter) return { kind: 'quarter', quarter: Number(quarter[1]) as 1 | 2 | 3 | 4, year: Number(quarter[2]) }
  if (/^\d{4}$/.test(value)) return { kind: 'year', year: Number(value) }
  if (value.startsWith('seasons:')) {
    const ids = value.slice(8).split(',').filter((id) => seasonById.has(id))
    return ids.length ? { kind: 'seasons', ids } : { kind: 'none' }
  }
  if (value.startsWith('custom:')) {
    const [, from, to] = value.split(':')
    if (from && to) return from <= to ? { kind: 'range', from, to } : { kind: 'range', from: to, to: from }
  }
  return { kind: 'named', label: value }
}

export function encodeSeasons(ids: string[]) {
  const ordered = seasonItems.map((s) => s.id).filter((id) => ids.includes(id))
  return ordered.length ? `seasons:${ordered.join(',')}` : ''
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

export function addDays(iso: string, n: number) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

export function monthBounds(year: number, month: number) {
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return { start: `${year}-${pad(month + 1)}-01`, end: `${year}-${pad(month + 1)}-${pad(last)}` }
}

export function quarterBounds(year: number, quarter: number) {
  const startMonth = (quarter - 1) * 3
  return { start: monthBounds(year, startMonth).start, end: monthBounds(year, startMonth + 2).end }
}

export function isMonthPast(year: number, month: number) {
  return year * 12 + month < TODAY_YEAR * 12 + TODAY_MONTH
}

export function isQuarterPast(year: number, quarter: number) {
  const endMonth = quarter * 3 - 1
  return year * 12 + endMonth < TODAY_YEAR * 12 + TODAY_MONTH
}

export function isYearPast(year: number) {
  return year < TODAY_YEAR
}

function bounds(sel: PeriodSelection): { start: string; end: string } | null {
  if (sel.kind === 'none') return null
  if (sel.kind === 'month') return monthBounds(sel.year, sel.month)
  if (sel.kind === 'quarter') return quarterBounds(sel.year, sel.quarter)
  if (sel.kind === 'year') return { start: `${sel.year}-01-01`, end: `${sel.year}-12-31` }
  if (sel.kind === 'next28') return { start: TODAY, end: NEXT28_END }
  if (sel.kind === 'range') return { start: sel.from, end: sel.to }
  if (sel.kind === 'seasons') {
    const items = sel.ids.map((id) => seasonById.get(id)).filter((s) => !!s)
    if (!items.length) return null
    const start = [...items].sort((a, b) => (a.start < b.start ? -1 : 1))[0].start
    const end = [...items].sort((a, b) => (a.end > b.end ? -1 : 1))[0].end
    return { start, end }
  }
  if (sel.label === 'Summer 2027') return { start: '2027-06-01', end: '2027-08-31' }
  return null
}

/** Resolved date range for the strip and the trigger. Empty when nothing is selected. */
export function periodRange(raw: string) {
  const sel = parsePeriod(raw)
  const span = bounds(sel)
  if (!span) return ''
  const text = `${fmtDay(span.start)} – ${fmtDay(span.end)}`
  return sel.kind === 'seasons' && !seasonsConsecutive(sel.ids) ? `${text} (with gaps)` : text
}

function seasonName(ids: string[]) {
  if (ids.length === 1) return seasonById.get(ids[0])?.code ?? 'Season'
  const group = seasonGroups.find((g) => g.items.length === ids.length && g.items.every((s) => ids.includes(s.id)))
  return group ? group.label : `${ids.length} seasons`
}

/** Short name shown in headers and on the trigger. */
export function periodLabel(raw: string) {
  const sel = parsePeriod(raw)
  if (sel.kind === 'none') return 'No period'
  if (sel.kind === 'month') return `${MONTHS[sel.month]} ${sel.year}`
  if (sel.kind === 'quarter') return `Q${sel.quarter} ${sel.year}`
  if (sel.kind === 'year') return String(sel.year)
  if (sel.kind === 'next28') return 'Next 28 days'
  if (sel.kind === 'range') return 'Custom'
  if (sel.kind === 'seasons') return seasonName(sel.ids)
  return sel.label
}

/** Trigger copy. Dates sit beside the name for seasons, custom ranges and multi-season picks. */
export function periodTrigger(raw: string): { name: string; dates?: string } {
  const sel = parsePeriod(raw)
  if (sel.kind === 'none') return { name: 'Select a period' }
  const dates = periodRange(raw)
  if (sel.kind === 'next28' || sel.kind === 'range') return { name: periodLabel(raw), dates }
  if (sel.kind === 'seasons') return { name: seasonName(sel.ids), dates }
  return { name: periodLabel(raw) }
}

function shortDay(iso: string) {
  const [, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]}`
}

function weekSlots(start: string, end: string) {
  const slots: string[] = []
  let cursor = start
  while (cursor <= end && slots.length < 6) {
    const remaining = daySpan(cursor, end)
    const last = addDays(cursor, (remaining <= 10 ? remaining : 7) - 1)
    const capped = last > end ? end : last
    slots.push(`${shortDay(cursor)} – ${shortDay(capped)}`)
    if (capped >= end) break
    cursor = addDays(capped, 1)
  }
  return slots
}

function monthNames(start: string, end: string) {
  const [ys, ms] = start.split('-').map(Number)
  const [ye, me] = end.split('-').map(Number)
  const names: string[] = []
  let y = ys
  let m = ms
  while ((y < ye || (y === ye && m <= me)) && names.length < 18) {
    names.push(MONTHS[m - 1])
    m += 1
    if (m > 12) { m = 1; y += 1 }
  }
  return names
}

export function periodSlots(raw: string) {
  if (LEGACY_SLOTS[raw]) return LEGACY_SLOTS[raw]
  const sel = parsePeriod(raw)
  if (sel.kind === 'none') return ['—']
  if (sel.kind === 'quarter') return [0, 1, 2].map((i) => MONTHS[(sel.quarter - 1) * 3 + i])
  if (sel.kind === 'year') return MONTHS
  const span = bounds(sel)
  if (!span) return ['—']
  return daySpan(span.start, span.end) <= 45 ? weekSlots(span.start, span.end) : monthNames(span.start, span.end)
}

/** Week rows for a month, the next 28 days and other short spans. Months for a quarter, a year or a long season run. */
export function periodIsWeekly(raw: string) {
  const sel = parsePeriod(raw)
  if (sel.kind === 'quarter' || sel.kind === 'year') return false
  if (sel.kind === 'named') return false
  if (sel.kind === 'month' || sel.kind === 'next28' || sel.kind === 'none') return true
  const span = bounds(sel)
  return !span || daySpan(span.start, span.end) <= 45
}

/** Keeps the original planning periods on their old index so Feb 2027 figures stay put. */
export function periodSeed(raw: string) {
  const i = LEGACY.indexOf(raw)
  return i >= 0 ? i : hash(raw || 'none') % 17
}
