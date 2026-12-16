/**
 * Whitbread / Premier Inn trading calendar.
 * A financial year ends on the Thursday closest to the last day of February.
 * Weeks run Friday to Thursday. Week 1 starts the Friday after the previous year-end.
 * Years are labelled by the calendar years they span, for example 2026/27.
 * Known years are seeded; later years follow the rule. Overrides correct a generated year.
 */

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export type TradingYear = { label: string; start: string; end: string; weeks: 52 | 53 }
export type TradingWeek = {
  id: string
  week: number
  year: string
  month: string
  start: string
  end: string
  range: string
  badge?: 'This week' | 'Next week'
}

/** Corrections to the generated rule. A field left unset keeps the generated value. */
const OVERRIDES: Record<string, Partial<Pick<TradingYear, 'start' | 'end' | 'weeks'>>> = {
  '2025/26': { end: '2026-02-26' },
  '2026/27': { start: '2026-02-27', end: '2027-02-25', weeks: 52 },
  '2027/28': { start: '2027-02-26', end: '2028-03-02', weeks: 53 },
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

function weekday(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

function dayCount(start: string, end: string) {
  const a = Date.parse(`${start}T00:00:00Z`)
  const b = Date.parse(`${end}T00:00:00Z`)
  return Math.round((b - a) / 86400000) + 1
}

function lastFebruaryDay(year: number) {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  return `${year}-02-${leap ? 29 : 28}`
}

/** Thursday closest to the given day. An equal distance keeps the earlier Thursday. */
export function closestThursday(iso: string) {
  const dow = weekday(iso)
  const back = (dow + 7 - 4) % 7
  const forward = (4 - dow + 7) % 7
  return forward < back ? addDays(iso, forward) : addDays(iso, -back)
}

function yearLabel(februaryYear: number) {
  return `${februaryYear - 1}/${String(februaryYear).slice(2)}`
}

function generatedEnd(februaryYear: number) {
  return closestThursday(lastFebruaryDay(februaryYear))
}

/** Financial years from 2025/26 through eight years on, seeded then extended by the rule. */
export function tradingYears(throughFebruary = 2034): TradingYear[] {
  const out: TradingYear[] = []
  for (let february = 2026; february <= throughFebruary; february++) {
    const label = yearLabel(february)
    const previous = out[out.length - 1]
    const override = OVERRIDES[label]
    const end = override?.end ?? generatedEnd(february)
    const start = override?.start ?? (previous ? addDays(previous.end, 1) : addDays(end, -(52 * 7 - 1)))
    const counted = dayCount(start, end) / 7
    const weeks = override?.weeks ?? (counted === 53 ? 53 : 52)
    out.push({ label, start, end, weeks })
  }
  return out
}

export const TRADING_YEARS = tradingYears()

function shortRange(start: string, end: string) {
  const [, sm, sd] = start.split('-').map(Number)
  const [, em, ed] = end.split('-').map(Number)
  return `${sd} ${SHORT_MONTHS[sm - 1]} – ${ed} ${SHORT_MONTHS[em - 1]}`
}

export function weeksForYears(years: TradingYear[], today: string): TradingWeek[] {
  const weeks: TradingWeek[] = []
  for (const year of years) {
    for (let n = 1; n <= year.weeks; n++) {
      const start = addDays(year.start, (n - 1) * 7)
      const end = addDays(start, 6)
      const [, month, ,] = start.split('-').map(Number)
      weeks.push({
        id: `${year.label}-${n}`,
        week: n,
        year: year.label,
        month: `${FULL_MONTHS[month - 1]} ${start.slice(0, 4)}`,
        start,
        end,
        range: shortRange(start, end),
      })
    }
  }
  const current = weeks.findIndex((w) => w.start <= today && today <= w.end)
  if (current >= 0) weeks[current].badge = 'This week'
  if (current >= 0 && weeks[current + 1]) weeks[current + 1].badge = 'Next week'
  return weeks
}

export function weekOn(today: string, years = TRADING_YEARS) {
  return weeksForYears(years, today).find((w) => w.start <= today && today <= w.end)
}

/** The financial year that contains the date, and the one after it. */
export function yearWindow(today: string, years = TRADING_YEARS) {
  const index = years.findIndex((y) => y.start <= today && today <= y.end)
  const current = years[Math.max(0, index)]
  const following = years[Math.min(years.length - 1, Math.max(0, index) + 1)]
  return { current, following, max: following.end }
}
