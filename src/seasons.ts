export type SeasonBadge = 'Current' | 'Next' | 'Open'
export type SeasonItem = { id: string; code: string; range: string; start: string; end: string; open?: boolean; badge?: SeasonBadge }
export type SeasonGroup = { id: string; label: string; items: SeasonItem[] }

/** Commercial seasons. Win 3 2027/28 is still open, so its end is the same length as this year's Win 3. */
export const seasonGroups: SeasonGroup[] = [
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

export const seasonItems = seasonGroups.flatMap((g) => g.items)
export const seasonById = new Map(seasonItems.map((s) => [s.id, s]))
export const CURRENT_SEASON = 'aut-b3-26'
export const NEXT_SEASON = 'win1-2627'

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function fmtDay(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

export function daySpan(start: string, end: string) {
  const a = new Date(`${start}T00:00:00Z`).getTime()
  const b = new Date(`${end}T00:00:00Z`).getTime()
  return Math.max(1, Math.round((b - a) / 86400000) + 1)
}

export function seasonWindow(ids: string[]) {
  const items = ids.map((id) => seasonById.get(id)).filter((s): s is SeasonItem => !!s)
  if (!items.length) return { label: 'No season selected', nights: 1, summary: 'Select' }
  const start = [...items].sort((a, b) => (a.start < b.start ? -1 : 1))[0]
  const latest = [...items].sort((a, b) => (a.start > b.start ? -1 : 1))[0]
  const end = [...items].sort((a, b) => (a.end > b.end ? -1 : 1))[0]
  const label = items.length === 1 && latest.open ? latest.range : latest.open && latest.end === end.end ? `${fmtDay(start.start)} onwards` : `${fmtDay(start.start)} – ${fmtDay(end.end)}`
  const summary = items.length === 1 ? `${items[0].code} · ${items[0].range}` : seasonGroups.some((g) => g.items.length === items.length && g.items.every((s) => ids.includes(s.id))) ? seasonGroups.find((g) => g.items.every((s) => ids.includes(s.id)) && g.items.length === items.length)!.label : `${items.length} seasons`
  return { label, nights: daySpan(start.start, end.end), summary }
}

/** True when the selected seasons sit next to each other in the commercial calendar. */
export function seasonsConsecutive(ids: string[]) {
  const idx = ids.map((id) => seasonItems.findIndex((s) => s.id === id)).filter((i) => i >= 0).sort((a, b) => a - b)
  for (let i = 1; i < idx.length; i++) if (idx[i] !== idx[i - 1] + 1) return false
  return true
}
