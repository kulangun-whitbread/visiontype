import type { AppState, Code } from './data'

const strategyWords: Record<Code, string> = {
  XV: 'Extreme Volume', V: 'Volume', VR: 'Volume-leaning', RV: 'Rate-leaning', R: 'Rate', XR: 'Extreme Rate', OFF: 'Off model',
}
import { directory } from './directory'

export const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/* ---------------------------------------------------------------------------
 * Personas, portfolios and the story clock used by the user journeys:
 *   1. Spot coastal towns falling behind and build a change for the hotels priced above demand
 *   2. React to an event at London Wembley Park, then follow the approval through
 * ------------------------------------------------------------------------- */

export type Persona = 'pm' | 'cl'
export type Clock = 'now' | '1h' | '14d'
export type Team = 'london' | 'north'
type PersonInfo = { name: string; first: string; initials: string; role: string }

/** Each portfolio is run by a pricing manager and a commercial lead. */
export const teams: Record<Team, Record<Persona, PersonInfo> & { portfolio: string }> = {
  london: {
    portfolio: 'london',
    pm: { name: 'Priya Shah', first: 'Priya', initials: 'PS', role: 'Pricing manager' },
    cl: { name: 'Alex Whitfield', first: 'Alex', initials: 'AW', role: 'Commercial lead' },
  },
  north: {
    portfolio: 'north',
    pm: { name: 'Aisha Khan', first: 'Aisha', initials: 'AK', role: 'Pricing manager' },
    cl: { name: 'Rowan Nkemelu', first: 'Rowan', initials: 'RN', role: 'Commercial lead' },
  },
}
/** London team, used where no portfolio context applies. */
export const personas = teams.london
/** The person for a role in the current team. */
export const who = (st: { team: Team; persona: Persona }, role: Persona = st.persona) => teams[st.team][role]
export const tradingDirector = 'Morgan Ellis'

export const clockLabel: Record<Clock, string> = {
  now: 'Mon 14 Dec 2026 · 10:40',
  '1h': 'Mon 14 Dec 2026 · 11:47',
  '14d': 'Mon 28 Dec 2026 · 09:15',
}

const pc = (key: string) => estateHotels.filter((h) => h.portfolio === key).length
export const portfolioViews = [
  { key: 'whole', label: 'Whole estate', owner: 'Every manager’s portfolio rolled up', get hotels() { return estateHotels.length }, rooms: '43,216', open: 31, opportunity: '£665k', revpar: '£88.40', gap: '−£3.60 · −3.9%', regions: ['London', 'Scotland', 'North', 'Northern Ireland', 'Midlands', 'East', 'Wales', 'South', 'Dublin', 'Cork', 'Baden Wurttemberg', 'Bavaria', 'Berlin', 'Hamburg', 'Hesse', 'Lower Saxony', 'North Rhine Westphalia', 'Saarland', 'Saxony', 'Schleswig Holstein'] },
  { key: 'london', label: 'London portfolio', owner: 'A. Whitfield', get hotels() { return pc('london') }, rooms: '8,940', open: 8, opportunity: '£184k', revpar: '£116.70', gap: '−£7.10 · −5.7%', regions: ['London'] },
  { key: 'north', label: 'North & Scotland portfolio', owner: 'R. Nkemelu', get hotels() { return pc('north') }, rooms: '13,720', open: 11, opportunity: '£217k', revpar: '£77.80', gap: '−£1.70 · −2.1%', regions: ['North', 'Scotland', 'Northern Ireland'] },
  { key: 'midlands', label: 'Midlands portfolio', owner: 'D. Ferreira', get hotels() { return pc('midlands') }, rooms: '8,240', open: 5, opportunity: '£122k', revpar: '£85.70', gap: '+£2.40 · +2.8%', regions: ['Midlands', 'East'] },
  { key: 'south', label: 'South portfolio', owner: 'S. Chowdhury', get hotels() { return pc('south') }, rooms: '12,316', open: 7, opportunity: '£142k', revpar: '£79.60', gap: '−£4.00 · −4.8%', regions: ['Wales', 'South'] },
  { key: 'ireland', label: 'Republic of Ireland portfolio', owner: 'C. Brennan', get hotels() { return pc('ireland') }, rooms: '700', open: 1, opportunity: '£18k', revpar: '£96.20', gap: '+£1.10 · +1.2%', regions: ['Dublin', 'Cork'] },
  { key: 'germany', label: 'Germany portfolio', owner: 'M. Keller', get hotels() { return pc('germany') }, rooms: '7,900', open: 2, opportunity: '£64k', revpar: '£68.90', gap: '−£2.10 · −3.0%', regions: ['Baden Wurttemberg', 'Bavaria', 'Berlin', 'Hamburg', 'Hesse', 'Lower Saxony', 'North Rhine Westphalia', 'Saarland', 'Saxony', 'Schleswig Holstein'] },
]
export const portfolioOf = (key: string) => portfolioViews.find((p) => p.key === key) || portfolioViews[0]

/** Example model names, to be confirmed by revenue data science. */
export const models = {
  forecast: 'Demand Forecast DF-4',
  challenger: 'Demand Forecast DF-5',
  elasticity: 'Price Response PR-2',
  logic: 'Ladder Logic LL-3',
}

/* ------------------------------ Estate hotels ------------------------------ */

export interface EstateHotel {
  name: string
  city?: string
  country?: string
  region: string
  portfolio: string
  lat: number
  lon: number
  revpar: number
  premium: number
  occ: number
  gap: number
  arr: number
}

const H = (name: string, region: string, portfolio: string, lat: number, lon: number, revpar: number, premium: number, occ: number, gap: number, arr: number): EstateHotel => ({ name, region, portfolio, lat, lon, revpar, premium, occ, gap, arr })

const curated: EstateHotel[] = [
  H('London Waterloo', 'London', 'london', 51.5, -0.11, 152, 4.2, 91, 2.4, 168),
  H('London Wembley Park', 'London', 'london', 51.56, -0.28, 118, -6.8, 86, -5.9, 137),
  H('London King’s Cross', 'London', 'london', 51.53, -0.12, 141, 1.9, 89, -1.2, 158),
  H('London Heathrow', 'London', 'london', 51.47, -0.45, 96, -3.1, 84, -3.8, 114),
  H('London Docklands', 'London', 'london', 51.5, 0.02, 109, 0.8, 82, 0.6, 133),
  H('Edinburgh Princes St', 'Scotland', 'north', 55.95, -3.19, 119, 3.6, 84, 4.1, 142),
  H('Glasgow Central', 'Scotland', 'north', 55.86, -4.25, 84, -1.4, 79, -2.2, 106),
  H('Aberdeen City', 'Scotland', 'north', 57.15, -2.1, 49, -9.6, 57, -12.4, 86),
  H('Inverness Centre', 'Scotland', 'north', 57.48, -4.22, 78, 2.7, 81, 1.8, 96),
  H('Manchester Piccadilly', 'North', 'north', 53.48, -2.23, 69, -4.0, 72, -8.6, 96),
  H('Leeds City Centre', 'North', 'north', 53.8, -1.55, 74, 1.1, 78, 0.4, 95),
  H('Newcastle Quayside', 'North', 'north', 54.97, -1.61, 71, 0.2, 77, -1.1, 92),
  H('York City Centre', 'North', 'north', 53.96, -1.08, 92, 5.3, 85, 3.6, 108),
  H('Liverpool Albert Dock', 'North', 'north', 53.4, -2.99, 79, 2.1, 83, 1.2, 95),
  H('Birmingham NEC', 'Midlands', 'midlands', 52.45, -1.72, 104, 0.6, 88, 2.9, 118),
  H('Nottingham Centre', 'Midlands', 'midlands', 52.95, -1.15, 66, -2.4, 75, -2.6, 88),
  H('Leicester Central', 'Midlands', 'midlands', 52.64, -1.13, 63, -1.0, 74, -0.8, 85),
  H('Coventry City', 'Midlands', 'midlands', 52.41, -1.51, 70, 1.5, 80, 1.9, 87),
  H('Derby Riverside', 'Midlands', 'midlands', 52.92, -1.48, 58, -3.7, 71, -4.4, 82),
  H('Cardiff Bay', 'Wales', 'south', 51.46, -3.17, 82, -6.2, 79, -5.2, 104),
  H('Swansea Waterfront', 'Wales', 'south', 51.62, -3.94, 64, -2.9, 73, -3.1, 88),
  H('Bristol City Centre', 'South', 'south', 51.45, -2.59, 88, 1.7, 82, 0.9, 107),
  H('Brighton Seafront', 'South', 'south', 50.82, -0.14, 74, 3.0, 66, -2.6, 112),
  H('Southampton West Quay', 'South', 'south', 50.9, -1.4, 72, -0.6, 78, -0.4, 92),
  H('Exeter Central', 'South', 'south', 50.72, -3.53, 67, 0.9, 76, 0.7, 88),
]

/** Hotels from the real directory get stable example metrics, kept close to the portfolio norm so the curated hotels above stay the stories. */
const directoryHotels: EstateHotel[] = directory.map(([country, region, portfolio, city, name, lat, lon]) => {
  const r = (n: string, span: number) => ((hash(name + n) % 1000) / 1000 - 0.5) * span
  const base = region === 'London' ? 112 : country === 'Germany' ? 84 : country === 'Republic of Ireland' ? 118 : region === 'South' ? 78 : 70
  const arr = Math.round(base * 1.25 + r('a', 28))
  const occ = Math.round(Math.max(52, Math.min(95, 79 + r('o', 24))))
  const gap = +(r('g', 12) - 1).toFixed(1)
  return { name, city: city || name.split(' ')[0], country, region, portfolio, lat, lon, arr, occ, gap, premium: +(r('p', 10)).toFixed(1), revpar: Math.round((arr * occ) / 100) }
})
export const estateHotels: EstateHotel[] = [...curated.map((h) => ({ ...h, country: 'United Kingdom', city: h.region === 'London' ? 'Central London' : undefined })), ...directoryHotels]
const byName = new Map(estateHotels.map((h) => [h.name, h]))

/** Estate hierarchy: Whole estate > Country > Region > City > Hotel. */
export const cityOf = (h: { name: string; city?: string }) => h.city ?? h.name.split(' ')[0]
export const scopeOf = (h: EstateHotel) => [h.country ?? 'United Kingdom', h.region, cityOf(h), h.name]
export const scopeLevels = ['Estate View', 'Country View', 'Region View', 'City View', 'Hotel View']
export const countries = ['United Kingdom', 'Republic of Ireland', 'Germany']
/** Seasons and events that make a scenario comparison worthwhile above city level. */
export const areaEvents: Record<string, string> = {
  London: 'Fall Out Boy Concert, North London, 4–6 Jun',
  Scotland: 'Stray Kids Concert, Glasgow, 30 May',
  Wales: 'Six Nations home matches, Feb',
  North: 'Christmas market weekends',
  Midlands: 'Winter trade fair season',
  South: 'Soft midweek demand, Jan–Feb',
}

/* ------------------------- Room types and rate types ------------------------ */

export const roomTypes = ['Double', 'Single', 'Twin', 'Family', 'Accessible', 'Premier Plus', 'hub by Premier Inn'] as const
export const rateTypes = ['Flex', 'Semi-Flex', 'Advance', 'Standard', 'Non-Flex', 'Corporate', 'Business', 'Offer', 'Other', 'Non-Flex Offer', 'Group'] as const
export const channels = ['PI Direct Website', 'PI Direct App', 'PI Business', 'Groups', 'CCC', 'Front Desk/Other', 'Expedia', 'Booking.com', 'TMC', 'Other OTA', 'Offline'] as const
const roomMix: Record<string, { factor: number; share: number; occ: number }> = {
  Double: { factor: 1, share: 46, occ: 1 },
  Single: { factor: 0.9, share: 6, occ: -2 },
  Twin: { factor: 1, share: 10, occ: -1 },
  Family: { factor: 1.12, share: 20, occ: -3 },
  Accessible: { factor: 1, share: 4, occ: -8 },
  'Premier Plus': { factor: 1.25, share: 9, occ: -5 },
  'hub by Premier Inn': { factor: 0.85, share: 5, occ: 2 },
}
const rateMix: Record<string, { factor: number; share: number }> = {
  Flex: { factor: 1.12, share: 22 },
  'Semi-Flex': { factor: 1, share: 16 },
  Advance: { factor: 0.88, share: 12 },
  Standard: { factor: 1.05, share: 14 },
  'Non-Flex': { factor: 0.92, share: 10 },
  Corporate: { factor: 0.92, share: 8 },
  Business: { factor: 0.95, share: 6 },
  Offer: { factor: 0.85, share: 4 },
  Other: { factor: 0.97, share: 2 },
  'Non-Flex Offer': { factor: 0.8, share: 3 },
  Group: { factor: 0.82, share: 3 },
}
/** Current average rate for a room type on a rate type at a hotel. */
export const rateFor = (h: EstateHotel, room: string, rate: string) => Math.round(h.arr * roomMix[room].factor * rateMix[rate].factor)
export const roomRows = (h: EstateHotel) => roomTypes.map((room) => ({ room, share: roomMix[room].share, occ: Math.max(30, Math.min(98, h.occ + roomMix[room].occ + (hash(h.name + room) % 5) - 2)), rate: Math.round(h.arr * roomMix[room].factor) }))
export const rateRows = (h: EstateHotel) => rateTypes.map((rate) => ({ rate, share: rateMix[rate].share, rateAvg: Math.round(h.arr * rateMix[rate].factor) }))

export type HotelMetric = 'revpar' | 'premium' | 'occ' | 'gap' | 'arr'
export const hotelMetrics: Record<HotelMetric, { label: string; fmt: (v: number) => string }> = {
  revpar: { label: 'RevPAR', fmt: (v) => `£${v.toFixed(0)}` },
  premium: { label: 'Premium vs competitors', fmt: (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%` },
  occ: { label: 'Occupancy', fmt: (v) => `${v.toFixed(0)}%` },
  gap: { label: 'RevPAR vs plan', fmt: (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%` },
  arr: { label: 'ARR', fmt: (v) => `£${v.toFixed(0)}` },
}

/** Small deterministic hash so period changes shift values repeatably. */

/**
 * Like-for-like comparison for a hotel metric, so a number is never shown out of context.
 * Money and occupancy metrics compare with the same period last year; plan and competitor
 * metrics are already a gap, so they compare with plan and the competitor median.
 */
export interface Comparison { cur: string; vs: string; delta: number; deltaText: string }
export function compareFor(h: EstateHotel, m: HotelMetric, period: string): Comparison {
  const v = metricFor(h, m, period)
  const noise = ((hash(h.name + m + period + 'ly') % 7) - 3) / 2
  if (m === 'gap') return { cur: hotelMetrics.gap.fmt(v), vs: 'vs plan', delta: v, deltaText: '' }
  if (m === 'premium') return { cur: hotelMetrics.premium.fmt(v), vs: 'vs competitor median', delta: v, deltaText: '' }
  if (m === 'occ') {
    const pts = h.gap * 0.7 + noise * 2
    const ly = v - pts
    return { cur: hotelMetrics.occ.fmt(v), vs: `vs ${ly.toFixed(0)}% in 2025`, delta: pts, deltaText: `${pts >= 0 ? '+' : '−'}${Math.abs(Math.round(pts))} pts` }
  }
  const pct = h.gap * 0.8 + noise * 1.5
  const ly = v / (1 + pct / 100)
  return { cur: hotelMetrics[m].fmt(v), vs: `vs ${hotelMetrics[m].fmt(ly)} in 2025`, delta: pct, deltaText: `${pct >= 0 ? '+' : '−'}${Math.abs(Math.round(pct))}%` }
}

/** Forward-looking value for a hotel metric over the chosen period. */
export function metricFor(h: EstateHotel, m: HotelMetric, period: string) {
  const base = h[m]
  const swing = ((hash(h.name + period) % 9) - 4) / 100
  if (m === 'premium' || m === 'gap') return base + swing * 40
  return base * (1 + swing)
}

/* ------------------------- Pricing logic changes --------------------------- */

export type LStatus = 'pending' | 'pending_cl' | 'processing' | 'live' | 'rejected' | 'returned' | 'auto'

/* --------------------------------- Intent ---------------------------------- */

/**
 * Every pricing change, manual or rule-driven, records why it was made. Each objective fixes the
 * metric it is judged on, a numeric target, the baseline the result is compared against and an
 * optional guardrail, so the outcome can be scored like for like.
 */
export type ObjKey = 'occupancy' | 'rate' | 'ratetype' | 'comp' | 'revpar' | 'event'
export interface Objective { label: string; metric: string; unit: ' pts' | '%'; value: number; hint: string; baselines: string[]; guardrails: string[] }

const fcst = 'Forecast without the change'
export const windows = ['Next 14 days', 'Next 28 days', 'Next 8 weeks']
export const objectives: Record<ObjKey, Objective> = {
  occupancy: { label: 'Increase occupancy', metric: 'Occupancy', unit: ' pts', value: 6, hint: 'Target uplift in occupancy points.', baselines: [fcst, 'Same period last year', 'Plan'], guardrails: ['ARR no more than 10% below baseline', 'RevPAR not below baseline', 'None'] },
  rate: { label: 'Increase average rate', metric: 'ARR', unit: '%', value: 8, hint: 'Target uplift in average room rate.', baselines: [fcst, 'Same period last year', 'Plan'], guardrails: ['Occupancy no more than 2 pts below baseline', 'Occupancy no more than 5 pts below baseline', 'None'] },
  ratetype: { label: 'Change rate type', metric: 'Net ARR by rate type', unit: '%', value: 5, hint: 'Target uplift in net rate after moving to the new rate type.', baselines: ['Previous rate type, same period', fcst], guardrails: ['Occupancy no more than 2 pts below baseline', 'Booking pace not below baseline', 'None'] },
  comp: { label: 'Match competitor rate', metric: 'Rate vs competitor median', unit: '%', value: 3, hint: 'Maximum gap to the competitor set median, above or below.', baselines: ['Competitor set median'], guardrails: ['Occupancy not below baseline', 'None'] },
  revpar: { label: 'Close RevPAR gap to plan', metric: 'RevPAR vs plan', unit: ' pts', value: 3, hint: 'Target improvement in the gap to plan, in points.', baselines: ['Plan', fcst], guardrails: ['Occupancy no more than 3 pts below plan', 'None'] },
  event: { label: 'Capture event demand', metric: 'RevPAR on event nights', unit: '%', value: 15, hint: 'Target uplift on the nights the event affects.', baselines: [fcst, 'Same event last year'], guardrails: ['Occupancy at 95% or above', 'Occupancy no more than 2 pts below baseline', 'None'] },
}
export const objKeys = Object.keys(objectives) as ObjKey[]

export interface Intent { objective: ObjKey; metric: string; value: number; target: string; baseline: string; guardrail: string; window: string }
export const targetText = (o: ObjKey, v: number) => (o === 'comp' ? `within ±${v}%` : `${v < 0 ? '−' : '+'}${Math.abs(v)}${objectives[o].unit}`)
export const makeIntent = (objective: ObjKey, value: number, baseline: string, guardrail: string, window: string, metric?: string): Intent => ({ objective, metric: metric ?? objectives[objective].metric, value, target: targetText(objective, value), baseline, guardrail, window })
/** One-line statement of the intent, e.g. "Occupancy +8 pts". */
export const intentShort = (i: Intent) => `${i.metric} ${i.target}`

export interface LogicChange {
  id: string
  hotel: string
  region: string
  portfolio: string
  event: string
  dates: string
  from: Code
  to: Code
  /** Price change in % (signed). */
  delta: number
  /** Price change per room night in £ (signed). */
  gbp: number
  /** Hours open at the start of the story. */
  hrs: number
  status: LStatus
  requested: string
  suggestedBy?: string
  pmBy?: string
  pmAt?: string
  pmReason?: string
  clBy?: string
  clAt?: string
  liveAt?: string
  urgent?: boolean
  rule?: string
  version?: number
  /** Why the change was made: the metric, expected effect and window it is judged on. */
  intent?: Intent
  returnReason?: string
  revisedBy?: string
  signals: [string, string][]
  impact: { revpar: string; occ: string; profpar: string }
  outcome?: string
  /** Pulls the hotel from sale on the listed channels, instead of changing its price. */
  removal?: boolean
}

const sig = {
  event: (t: string): [string, string] => ['Event announced', t],
  search: (v: string): [string, string] => ['Search demand', v],
  pace: (v: string): [string, string] => ['Booking pace vs last year', v],
  comp: (v: string): [string, string] => ['Competitor rates', v],
  occ: (v: string): [string, string] => ['Forecast occupancy', v],
}

export const WEMBLEY = 'wembley'

const baseLogicChanges: LogicChange[] = [
  {
    id: WEMBLEY, hotel: 'London Wembley Park', region: 'London', portfolio: 'london',
    event: 'Fall Out Boy Concert, North London', dates: 'Fri 4 – Sun 6 Jun',
    from: 'VR', to: 'XR', delta: 22, gbp: 30, hrs: 2, status: 'pending', requested: '08:40, Mon 14 Dec', suggestedBy: 'System',
    signals: [sig.event('Tottenham Hotspur Stadium, North London Market'), sig.search('3.1× normal for 4–6 Jun'), sig.pace('+41% for event nights'), sig.comp('Comp set median up 26% to £178'), sig.occ('97% at current rate')],
    impact: { revpar: '+£31 per room night', occ: '−1 pt to 96%', profpar: '+£48k over 3 nights' },
    intent: makeIntent('event', 22, fcst, 'Occupancy at 95% or above', '4–6 Jun', 'ARR on event nights'),
  },
  {
    id: 'kingscross', hotel: 'London Edmonton', region: 'London', portfolio: 'london',
    event: 'Stray Kids Concert, North London', dates: 'Tue 13 Jul',
    from: 'VR', to: 'R', delta: 17, gbp: 26, hrs: 5, status: 'pending_cl', requested: '05:40, Mon 14 Dec', suggestedBy: 'Tom Reid', pmBy: 'Tom Reid', pmAt: '07:12, Mon 14 Dec', pmReason: 'Event demand',
    signals: [sig.event('Tottenham Hotspur Stadium, North London Market'), sig.pace('+28% for 13 Jul'), sig.comp('Comp set median up 14%'), sig.occ('94% at current rate')],
    impact: { revpar: '+£22 per room night', occ: '−2 pts to 92%', profpar: '+£31k over the night' },
  },
  {
    id: 'heathrow', hotel: 'London Heathrow', region: 'London', portfolio: 'london',
    event: 'U2 Concert, Heathrow', dates: 'Tue 22 – Thu 24 Dec',
    from: 'V', to: 'RV', delta: 16, gbp: 15, hrs: 7, status: 'pending_cl', requested: '03:40, Mon 14 Dec', suggestedBy: 'Priya Shah', pmBy: 'Priya Shah', pmAt: '06:55, Mon 14 Dec', pmReason: 'Forecast change',
    signals: [sig.search('1.8× normal'), sig.pace('+19%'), sig.occ('92% at current rate')],
    impact: { revpar: '+£12 per room night', occ: '−2 pts to 90%', profpar: '+£18k over 3 nights' },
  },
  {
    id: 'glasgow', hotel: 'Glasgow Central', region: 'Scotland', portfolio: 'north',
    event: 'Stray Kids Concert, Glasgow', dates: 'Sun 30 May',
    from: 'VR', to: 'R', delta: 13, gbp: 14, hrs: 6, status: 'pending', requested: '04:40, Mon 14 Dec', suggestedBy: 'System',
    signals: [sig.event('OVO Hydro, Glasgow'), sig.pace('+24%'), sig.occ('93% at current rate')],
    impact: { revpar: '+£11 per room night', occ: '−2 pts to 91%', profpar: '+£14k over the night' },
  },
  {
    id: 'nec', hotel: 'Manchester Piccadilly', region: 'North', portfolio: 'north',
    event: 'Fall Out Boy Concert, Manchester', dates: 'Thu 3 Jun',
    from: 'VR', to: 'RV', delta: 11, gbp: 13, hrs: 12, status: 'pending', requested: '22:40, Sun 13 Dec', suggestedBy: 'System',
    signals: [sig.event('Co-op Live, Manchester'), sig.pace('+17%'), sig.occ('91% at current rate')],
    impact: { revpar: '+£10 per room night', occ: '−1 pt to 90%', profpar: '+£12k over the night' },
  },
  {
    id: 'brighton-clocks', hotel: 'London Tottenham Hale', region: 'London', portfolio: 'london',
    event: 'U2 Concert, North London', dates: 'Fri 25 Jun',
    from: 'VR', to: 'R', delta: 15, gbp: 18, hrs: 3, status: 'pending', requested: '07:10, Mon 14 Dec', suggestedBy: 'System',
    signals: [sig.event('Tottenham Hotspur Stadium, additional date, North London Market'), sig.search('2.4× normal for 25 Jun'), sig.pace('+22% for event nights'), sig.occ('91% at current rate')],
    impact: { revpar: '+£16 per room night', occ: '−1 pt to 90%', profpar: '+£9k over the night' },
    intent: makeIntent('event', 15, fcst, 'Occupancy at 90% or above', '25 Jun', 'ARR on event nights'),
  },
  {
    id: 'newquay-fireworks', hotel: 'London Kensington Olympia', region: 'London', portfolio: 'london',
    event: 'Muse Concert, Hyde Park', dates: 'Sat 26 Jun',
    from: 'V', to: 'RV', delta: 12, gbp: 14, hrs: 8, status: 'pending', requested: '23:15, Sun 13 Dec', suggestedBy: 'System',
    signals: [sig.event('British Summer Time, Hyde Park'), sig.search('1.9× normal for 26 Jun'), sig.pace('+19%'), sig.occ('88% at current rate')],
    impact: { revpar: '+£12 per room night', occ: '−2 pts to 86%', profpar: '+£7k over the night' },
    intent: makeIntent('event', 12, fcst, 'Occupancy no more than 2 pts below baseline', '26 Jun', 'ARR on event night'),
  },
  {
    id: 'rail', hotel: 'London Waterloo', region: 'London', portfolio: 'london',
    event: 'Fall Out Boy Concert, Central London', dates: 'Tue 22 – Wed 23 Dec',
    from: 'RV', to: 'VR', delta: -11, gbp: -18, hrs: 4, status: 'pending', requested: '06:40, Mon 14 Dec', suggestedBy: 'System',
    signals: [['Disruption', 'Mainline services into Waterloo and Euston affected'], sig.pace('−14% arrivals forecast'), sig.occ('78% at current rate')],
    impact: { revpar: '+£3 per room night', occ: '+7 pts to 85%', profpar: '+£5k over 2 nights' },
  },
  // Auto-applied within thresholds
  { id: 'auto-york', hotel: 'York City Centre', region: 'North', portfolio: 'north', event: 'Stray Kids Concert, York', dates: 'Fri 18 – Sat 19 Dec', from: 'VR', to: 'RV', delta: 6, gbp: 6, hrs: 1, status: 'auto', requested: '09:38, Mon 14 Dec', rule: 'Booking pace vs LY ≥ +15% → push rate', signals: [sig.pace('+18%')], impact: { revpar: '+£5', occ: '−1 pt', profpar: '+£3k' }, intent: makeIntent('rate', 6, fcst, 'Occupancy no more than 2 pts below baseline', 'Next 14 days') },
  { id: 'auto-bristol', hotel: 'Bristol City Centre', region: 'South', portfolio: 'south', event: 'Muse Concert, Bristol', dates: 'Tue 15 – Wed 16 Dec', from: 'VR', to: 'V', delta: -5, gbp: -5, hrs: 2, status: 'auto', requested: '08:42, Mon 14 Dec', rule: 'Forecast occupancy ≤ 55% → push volume', signals: [sig.occ('54%')], impact: { revpar: '+£2', occ: '+6 pts', profpar: '+£1k' }, intent: makeIntent('occupancy', 6, fcst, 'ARR no more than 10% below baseline', 'Next 14 days') },
  { id: 'auto-leeds', hotel: 'Leeds City Centre', region: 'North', portfolio: 'north', event: 'Fall Out Boy Concert, Leeds', dates: 'Sat 19 Dec', from: 'RV', to: 'R', delta: 8, gbp: 7, hrs: 3, status: 'auto', requested: '07:30, Mon 14 Dec', rule: 'Forecast occupancy ≥ 92% → push rate', signals: [sig.occ('93%')], impact: { revpar: '+£6', occ: '−1 pt', profpar: '+£2k' }, intent: makeIntent('rate', 8, fcst, 'Occupancy no more than 2 pts below baseline', 'Next 14 days') },
  { id: 'auto-docklands', hotel: 'London Docklands', region: 'London', portfolio: 'london', event: 'U2 Concert, Central London', dates: 'Mon 21 Dec', from: 'VR', to: 'V', delta: -7, gbp: -9, hrs: 4, status: 'auto', requested: '06:40, Mon 14 Dec', rule: 'Competitor rate gap ≤ −8% → push volume', signals: [sig.comp('Comp set median down 9%')], impact: { revpar: '+£3', occ: '+5 pts', profpar: '+£2k' }, intent: makeIntent('comp', 3, 'Competitor set median', 'Occupancy not below baseline', 'Next 14 days') },
  // Previously approved and tracked
  { id: 'tr-nec', hotel: 'Birmingham NEC', region: 'Midlands', portfolio: 'midlands', event: 'Winter trade fair', dates: '1–3 Dec', from: 'VR', to: 'R', delta: 14, gbp: 16, hrs: 0, status: 'live', requested: '24 Nov', suggestedBy: 'Dan Moss', pmBy: 'Dan Moss', pmAt: '24 Nov', clBy: 'D. Ferreira', clAt: '24 Nov', liveAt: '24 Nov', signals: [sig.pace('+22%')], impact: { revpar: '+£14', occ: '−1 pt', profpar: '+£21k' }, outcome: 'RevPAR +6.2% vs forecast', intent: makeIntent('event', 5, fcst, 'None', '1–3 Dec', 'RevPAR') },
  { id: 'tr-edinburgh', hotel: 'Edinburgh Princes St', region: 'Scotland', portfolio: 'north', event: 'New Year selling faster than last year', dates: '28–31 Dec', from: 'RV', to: 'XR', delta: 18, gbp: 26, hrs: 0, status: 'live', requested: '8 Dec', suggestedBy: 'Aisha Khan', pmBy: 'Aisha Khan', pmAt: '8 Dec', clBy: 'R. Nkemelu', clAt: '8 Dec', liveAt: '8 Dec', signals: [sig.pace('+22%')], impact: { revpar: '+£24', occ: '−1 pt', profpar: '+£38k' }, outcome: 'Pace holding at +19%', intent: makeIntent('rate', 18, 'Same period last year', 'Booking pace stays above +15% vs last year', '28–31 Dec') },
  { id: 'tr-cardiff', hotel: 'Dublin City Centre Temple Bar', region: 'Dublin', portfolio: 'ireland', event: 'Fall Out Boy Concert, Dublin', dates: 'Tue 1 Jun', from: 'V', to: 'R', delta: 16, gbp: 17, hrs: 0, status: 'live', requested: '10 Dec', suggestedBy: 'Tom Reid', pmBy: 'Tom Reid', pmAt: '10 Dec', clBy: 'S. Chowdhury', clAt: '10 Dec', liveAt: '10 Dec', signals: [sig.event('3Arena, Dublin Market')], impact: { revpar: '+£15', occ: '0 pts', profpar: '+£19k' }, outcome: 'Too early to judge', intent: makeIntent('event', 16, fcst, 'Occupancy no more than 2 pts below baseline', '1 Jun', 'ARR on concert night') },
  { id: 'tr-liverpool', hotel: 'Liverpool Albert Dock', region: 'North', portfolio: 'north', event: 'Christmas market weekends', dates: '11–13 Dec', from: 'V', to: 'RV', delta: 12, gbp: 13, hrs: 0, status: 'live', requested: '5 Dec', suggestedBy: 'Aisha Khan', pmBy: 'Aisha Khan', pmAt: '5 Dec', clBy: 'R. Nkemelu', clAt: '5 Dec', liveAt: '5 Dec', signals: [sig.pace('+17%')], impact: { revpar: '+£10', occ: '−1 pt', profpar: '+£12k' }, outcome: 'ARR +12% as intended', intent: makeIntent('rate', 12, fcst, 'Occupancy no more than 2 pts below baseline', '11–13 Dec') },
  { id: 'tr-oxford', hotel: 'Oxford Centre', region: 'South', portfolio: 'south', event: 'Weak midweek demand', dates: '14–18 Dec', from: 'VR', to: 'V', delta: -9, gbp: -10, hrs: 0, status: 'live', requested: '7 Dec', suggestedBy: 'Tom Reid', pmBy: 'Tom Reid', pmAt: '7 Dec', clBy: 'S. Chowdhury', clAt: '7 Dec', liveAt: '7 Dec', signals: [sig.occ('52% at current rate')], impact: { revpar: '+£4', occ: '+8 pts', profpar: '+£6k' }, outcome: 'Occupancy recovering', intent: makeIntent('occupancy', 8, fcst, 'ARR no more than 10% below baseline', '14–18 Dec') },
  { id: 'tr-newcastle', hotel: 'Newcastle Quayside', region: 'North', portfolio: 'north', event: 'St James’ Park match, Newcastle', dates: '12 Dec', from: 'RV', to: 'R', delta: 11, gbp: 12, hrs: 0, status: 'live', requested: '6 Dec', suggestedBy: 'Aisha Khan', pmBy: 'Aisha Khan', pmAt: '6 Dec', clBy: 'R. Nkemelu', clAt: '6 Dec', liveAt: '6 Dec', signals: [sig.event('Home fixture, 52,000 capacity')], impact: { revpar: '+£9', occ: '0 pts', profpar: '+£8k' }, outcome: 'Sold out at the higher rate', intent: makeIntent('event', 11, fcst, 'None', '12 Dec', 'ARR on match night') },
]

// For the demo, the engine handles the vast majority of changes: only a few need a person.
const stillPending = new Set([WEMBLEY, 'kingscross', 'glasgow', 'nec', 'brighton-clocks', 'newquay-fireworks'])
const demoteRules: Record<string, string> = {
  heathrow: 'Forecast occupancy ≥ 92% → push rate',
  nec: 'Booking pace vs LY ≥ +15% → push rate', rail: 'Competitor rate gap ≤ −8% → push volume',
}
const autoRules: [string, string, ObjKey, string][] = [
  ['Forecast occupancy above 92%', 'Forecast occupancy ≥ 92% → push rate', 'rate', 'RV'],
  ['Soft midweek demand', 'Forecast occupancy ≤ 55% → push volume', 'occupancy', 'V'],
  ['Booking pace ahead of last year', 'Booking pace vs LY ≥ +15% → push rate', 'rate', 'RV'],
  ['Competitor rates drop', 'Competitor rate gap ≤ −8% → push volume', 'comp', 'V'],
]
const CONCERT_ACTS = ['Fall Out Boy', 'Stray Kids', 'U2', 'Muse']

/** Same shape as the approval spikes: the act, then Concert, then a short place. */
function concertSpike(h: { name: string; city?: string; region: string }, i: number) {
  const act = CONCERT_ACTS[Math.abs(i) % CONCERT_ACTS.length]
  let place = h.city ?? h.name.split(' ')[0]
  if (h.region === 'London' || place === 'Central London') {
    if (/heathrow|gatwick|stansted|luton|airport/i.test(h.name)) place = 'Heathrow'
    else if (/wembley|tottenham|edmonton|enfield|hendon|harrow|brent|neasden|willesden|finchley|barnet/i.test(h.name)) place = 'North London'
    else if (/kensington|hyde|olympia|paddington|marylebone/i.test(h.name)) place = 'Hyde Park'
    else place = 'Central London'
  }
  return `${act} Concert, ${place}`
}

const generatedAuto: LogicChange[] = estateHotels.slice(0, 125).map((h, i) => {
  const [, rule, obj, to] = autoRules[i % autoRules.length]
  const event = concertSpike(h, i)
  const delta = ((i * 7) % 7 + 3) * (to === 'V' ? -1 : 1)
  const gbp = Math.round(delta * 0.9)
  const hh = String(9 - (i % 8)).padStart(2, '0')
  return {
    id: `auto-gen-${i}`, hotel: h.name, region: h.region, portfolio: h.portfolio, event, dates: 'Next 14 days', from: 'VR', to: to as Code, delta, gbp, hrs: i < 25 ? 1 + (i % 20) : 30 + (i % 90), status: 'auto' as LStatus,
    requested: `${hh}:${String((i * 13) % 60).padStart(2, '0')}, Mon 14 Dec`, rule, signals: [sig.occ(`${60 + ((i * 5) % 35)}%`)], impact: { revpar: `+£${2 + (i % 5)}`, occ: '+2 pts', profpar: `+£${1 + (i % 3)}k` },
    intent: makeIntent(obj, Math.abs(delta), fcst, 'Occupancy no more than 2 pts below baseline', 'Next 14 days'),
  }
})
export const initialLogicChanges: LogicChange[] = [
  ...baseLogicChanges.map((c) => (demoteRules[c.id] && !stillPending.has(c.id) ? { ...c, status: 'auto' as LStatus, rule: demoteRules[c.id], hrs: Math.min(c.hrs, 6) } : c)),
  ...generatedAuto,
]

export const initialTracked: Record<string, number> = { 'tr-nec': 14, 'tr-edinburgh': 7, 'tr-cardiff': 14, 'tr-liverpool': 7, 'tr-oxford': 7, 'tr-newcastle': 14 }

export type Thresholds = { pm: number; cl: number; pmGbp: number; clGbp: number }
export const initialThresholds: Thresholds = { pm: 10, cl: 15, pmGbp: 12, clGbp: 20 }

/** Who must approve a change of this size, given the user-provided thresholds. */
export function approvalNeed(c: { delta: number; gbp: number }, t: Thresholds): 'none' | 'pm' | 'cl' {
  const p = Math.abs(c.delta), g = Math.abs(c.gbp)
  if (p > t.cl || g > t.clGbp) return 'cl'
  if (p > t.pm || g > t.pmGbp) return 'pm'
  return 'none'
}

/** Status after applying current thresholds: pending changes now within them are auto-applied. */
export function effStatus(c: LogicChange, t: Thresholds): LStatus {
  if (c.status === 'pending' && approvalNeed(c, t) === 'none') return 'auto'
  return c.status
}

/** How far over the relevant threshold a change is, in percentage points. */
export function overBy(c: LogicChange, t: Thresholds) {
  const stage = c.status === 'pending_cl' && approvalNeed(c, t) === 'cl' ? 'cl' : 'pm'
  const th = stage === 'cl' ? t.cl : t.pm
  return { stage, th, over: Math.max(0, Math.abs(c.delta) - th) }
}

export const openHours = (c: LogicChange, clock: Clock) => c.hrs + (clock === '1h' ? 1 : clock === '14d' ? 336 : 0)

/** Illustrative radius for a pending change. The same id always returns the same distance. */
export function impactKm(id: string) {
  return [2, 3, 5, 8, 4, 12, 6, 15, 7, 10][hash(id) % 10]
}

/** Fictitious count of hotels touched by a change. Wembley is the worked example. */
export function impactedHotels(id: string) {
  return id === WEMBLEY ? 22 : 6 + (hash(id + 'hotels') % 28)
}

/** Fictitious count of hotels inside that radius. Wembley is the worked example. */
export function regionImpact(c: { id: string; hotel: string }) {
  const km = impactKm(c.id)
  const place = c.id === WEMBLEY ? 'North London' : c.hotel
  return `${impactedHotels(c.id)} hotels within ${km}km of ${place} expected to be impacted`
}

/** Plain status text for a change awaiting approval, in the second person when the current user is the approver. */
export const awaitingText = (s: LStatus, persona: Persona) =>
  s === 'pending' ? (persona === 'pm' ? 'Awaiting your approval' : 'Awaiting pricing manager') : s === 'pending_cl' ? (persona === 'cl' ? 'Awaiting your approval' : 'Awaiting commercial lead') : null

/** Changes waiting on this persona's decision. */
export const isMine = (c: LogicChange, persona: Persona, t: Thresholds) => (persona === 'pm' ? effStatus(c, t) === 'pending' : c.status === 'pending_cl')

export const inPortfolio = (c: { portfolio: string }, key: string) => key === 'whole' || c.portfolio === key

/** Who approves at each stage for a change's portfolio. */
export const clFor = (c: { portfolio: string }) => (c.portfolio === 'north' ? teams.north.cl.name : c.portfolio === 'london' ? teams.london.cl.name : portfolioOf(c.portfolio).owner)
export const pmFor = (c: { portfolio: string }) => (c.portfolio === 'north' ? teams.north.pm.name : c.portfolio === 'london' ? teams.london.pm.name : 'Pricing manager')

/** Top changes by size of move or by how long they have waited. */
export const sortChanges = (list: LogicChange[], by: 'delta' | 'time', clock: Clock) =>
  [...list].sort((a, b) => (by === 'delta' ? Math.abs(b.delta) - Math.abs(a.delta) : openHours(b, clock) - openHours(a, clock)))

/** Deterministic spread of last 4 weeks' strategy moves, used to preview thresholds. */
export const recentMoves = Array.from({ length: 612 }, (_, i) => {
  const r = ((i * 2654435761) >>> 0) / 4294967296
  return { delta: Math.round(-Math.log(1 - r * 0.995) * 5.2 * 10) / 10, gbp: Math.round(-Math.log(1 - r * 0.995) * 6) }
})

/* ------------------------------ Decision logic ----------------------------- */

export const signalsList = ['Forecast occupancy', 'Booking pace vs last year', 'Competitor rate gap', 'Search demand index', 'Event category', 'Days to arrival']
export const ops = ['<', '≤', '=', '≥', '>']
export const thenOptions = ['XV', 'V', 'VR', 'RV', 'R', 'XR', 'Up one tier', 'Down one tier']
export const thenLabel = (v: string) => (v === 'Up one tier' ? 'Push rate' : v === 'Down one tier' ? 'Push volume' : v in strategyWords ? strategyWords[v as Code] : v)
export const signalUnit: Record<string, string> = { 'Forecast occupancy': '%', 'Booking pace vs last year': '%', 'Competitor rate gap': '%', 'Search demand index': '', 'Event category': '', 'Days to arrival': 'days' }

export interface Rule {
  id: string
  from: string
  signal: string
  op: string
  value: string
  then: string
  active: boolean
  /** What the rule is meant to achieve. */
  intent: ObjKey
}

export const initialRules: Rule[] = [
  { id: 'r1', from: 'Any', signal: 'Forecast occupancy', op: '≥', value: '92', then: 'R', active: true, intent: 'rate' },
  { id: 'r2', from: 'Any', signal: 'Forecast occupancy', op: '≤', value: '55', then: 'V', active: true, intent: 'occupancy' },
  { id: 'r3', from: 'Any', signal: 'Event category', op: '=', value: 'A (major stadium)', then: 'XR', active: true, intent: 'event' },
  { id: 'r4', from: 'Any', signal: 'Booking pace vs last year', op: '≥', value: '15', then: 'Up one tier', active: true, intent: 'rate' },
  { id: 'r5', from: 'Any', signal: 'Competitor rate gap', op: '≤', value: '-8', then: 'Down one tier', active: true, intent: 'comp' },
]

/** The rule set by the commercial lead in journey 2. */
export const storyRule: Rule = { id: 'r6', from: 'VR', signal: 'Search demand index', op: '≥', value: '140', then: 'RV', active: true, intent: 'rate' }

export const ruleText = (r: Rule) => `${r.from === 'Any' ? '' : `When on ${thenLabel(r.from)}, `}IF ${r.signal} ${r.op} ${r.value}${signalUnit[r.signal] && r.signal !== 'Event category' ? signalUnit[r.signal] : ''} THEN ${r.then.includes('tier') ? thenLabel(r.then).toLowerCase() : `move to ${thenLabel(r.then)}`}`

export const initialLogicHistory: [string, string, string][] = [
  ['2 Dec', 'Alex Whitfield', 'Raised commercial lead approval threshold from 12% to 15%'],
  ['18 Nov', 'Priya Shah', 'Added rule: IF Competitor rate gap ≤ −8% THEN down one tier'],
  ['4 Nov', 'Alex Whitfield', 'Added rule: IF Event category = A (major stadium) THEN push rate to Extreme Rate'],
  ['21 Oct', 'Morgan Ellis', 'Set portfolio guardrails: floor £59, cap £249'],
]

export const storyAutoChange: LogicChange = {
  id: 'auto-story', hotel: 'London Docklands', region: 'London', portfolio: 'london', event: 'Search demand index reached 146', dates: 'Fri 18 – Sat 19 Dec',
  from: 'VR', to: 'RV', delta: 7, gbp: 9, hrs: 0, status: 'auto', requested: 'Just now', rule: ruleText(storyRule),
  signals: [['Search demand index', '146 (rule threshold 140)'], ['Booking pace vs last year', '+9%']], impact: { revpar: '+£7 per room night', occ: '−1 pt to 88%', profpar: '+£4k over 2 nights' }, intent: makeIntent('rate', 7, fcst, 'Occupancy no more than 2 pts below baseline', 'Next 14 days'),
}

/* ------------------------- Workspace scenarios --------------------------- */

export const ABERDEEN = 'aberdeen'

/** Current strategy tier per hotel (illustrative). */
const tierOverride: Record<string, Code> = { 'Aberdeen City': 'VR', 'Cardiff Bay': 'R', 'London Wembley Park': 'VR', 'Edinburgh Princes St': 'XR' }
export const tierOf = (h: EstateHotel): Code => tierOverride[h.name] ?? (h.occ >= 88 ? 'RV' : h.occ >= 78 ? 'VR' : 'V')
export const hotelByName = (name: string) => byName.get(name) ?? estateHotels[0]

export interface Scenario { key: string; label: string; to: Code; delta: number; gbp: number; occ: [number, number]; revpar: [number, number]; profpar: [number, number]; conf: number; note: string }

const tierAt = (from: Code, step: number): Code => {
  const order: Code[] = ['XV', 'V', 'VR', 'RV', 'R', 'XR']
  return order[Math.max(0, Math.min(5, order.indexOf(from === 'OFF' ? 'VR' : from) + step))]
}

/** Four options to compare: stay, one tier, one tier plus a lever, two tiers. Direction follows the problem. */
export function scenariosFor(from: Code, dir: 'down' | 'up', arr: number): Scenario[] {
  const s = dir === 'down' ? -1 : 1
  const g = (pct: number) => Math.round((arr * pct) / 100)
  const t1 = tierAt(from, s), t2 = tierAt(from, 2 * s)
  const n = (c: Code) => (c === from ? `Stay on ${strategyWords[c]}` : dir === 'down' ? `Push volume to ${strategyWords[c]}` : `Push rate to ${strategyWords[c]}`)
  return dir === 'down'
    ? [
        { key: 'stay', label: n(from), to: from, delta: 0, gbp: 0, occ: [-1, 1], revpar: [-1, 1], profpar: [-3, 1], conf: 84, note: 'Keep the current strategy and wait for demand to recover.' },
        { key: 'one', label: n(t1), to: t1, delta: -8, gbp: g(-8), occ: [5, 8], revpar: [2, 4], profpar: [12, 20], conf: 78, note: 'Competitive pricing to recover bookings.' },
        { key: 'lever', label: `${strategyWords[t1]} with a midweek offer`, to: t1, delta: -14, gbp: g(-14), occ: [8, 12], revpar: [3, 6], profpar: [18, 30], conf: 72, note: 'Volume pricing plus a 2-night midweek offer.' },
        { key: 'two', label: n(t2), to: t2, delta: -18, gbp: g(-18), occ: [11, 15], revpar: [0, 3], profpar: [4, 14], conf: 64, note: 'Lowest anchors to fill rooms, at a lower ARR.' },
      ]
    : [
        { key: 'stay', label: n(from), to: from, delta: 0, gbp: 0, occ: [-1, 1], revpar: [-1, 1], profpar: [-2, 2], conf: 84, note: 'Keep the current strategy.' },
        { key: 'one', label: n(t1), to: t1, delta: 8, gbp: g(8), occ: [-2, 0], revpar: [5, 8], profpar: [10, 16], conf: 80, note: 'Push rate one step while demand is firm.' },
        { key: 'lever', label: `${strategyWords[t1]} with a 2-night minimum`, to: t1, delta: 12, gbp: g(12), occ: [-3, -1], revpar: [7, 11], profpar: [14, 22], conf: 74, note: 'Higher rate and a minimum stay on peak nights.' },
        { key: 'two', label: n(t2), to: t2, delta: 18, gbp: g(18), occ: [-6, -2], revpar: [8, 14], profpar: [12, 26], conf: 66, note: 'Highest anchors to maximise ARR.' },
      ]
}

/** Recommended option for a risk setting: cautious favours small moves, bold favours larger ones. */
export const recommendedFor = (risk: number) => (risk <= 2 ? 1 : risk <= 4 ? 2 : 3)

/** Projected range for an option at a risk setting. Higher risk widens the range. */
export const projected = (o: Scenario, risk: number, k: 'occ' | 'revpar' | 'profpar'): [number, number] => {
  const [lo, hi] = o[k]
  const f = 0.8 + risk * 0.07
  return [Math.round(lo * f * (1 - 0.05 * risk) * 10) / 10, Math.round(hi * f * (1 + 0.05 * risk) * 10) / 10]
}

export const directionFor = (h: EstateHotel): 'down' | 'up' => (h.occ < 78 ? 'down' : 'up')
export const workspaceScenarios = (name: string) => {
  const h = hotelByName(name)
  return scenariosFor(tierOf(h), directionFor(h), h.arr)
}

const hotelSignals = (h: EstateHotel): [string, string][] =>
  h.name === 'Aberdeen City'
    ? [['RevPAR vs plan', '−12.4%'], ['Forecast occupancy', '57% vs 69% required'], ['Booking pace vs last year', '−11%'], ['Competitor rates', 'Our rates 9.6% above comp set'], ['Local demand', 'Offshore energy conference moved to Stavanger']]
    : [['RevPAR vs plan', `${h.gap >= 0 ? '+' : '−'}${Math.abs(h.gap)}%`], ['Forecast occupancy', `${h.occ}%`], ['Rate vs competitors', `${h.premium >= 0 ? '+' : '−'}${Math.abs(h.premium)}%`]]

/** A change built in Workspace from a chosen scenario. */
export function buildChange(name: string, opt: number, team: Team, risk = 3): LogicChange {
  const h = hotelByName(name)
  const o = workspaceScenarios(name)[opt]
  const pm = teams[team].pm.name
  const [ol, oh] = projected(o, risk, 'occ'), [rl, rh] = projected(o, risk, 'revpar'), [pl, ph] = projected(o, risk, 'profpar')
  return {
    id: name === 'Aberdeen City' ? ABERDEEN : `ws-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`,
    hotel: h.name, region: h.region, portfolio: h.portfolio,
    event: name === 'Aberdeen City' ? 'RevPAR 12% below plan as offshore energy demand softens' : `${h.name} is ${Math.abs(h.gap)}% ${h.gap < 0 ? 'below' : 'above'} RevPAR plan`,
    dates: 'Next 28 days', from: tierOf(h), to: o.to, delta: o.delta, gbp: o.gbp, hrs: 0, status: 'pending', version: 1,
    requested: '10:44, Mon 14 Dec', suggestedBy: pm, pmBy: pm, pmAt: '10:44, Mon 14 Dec', pmReason: 'Below target',
    signals: hotelSignals(h),
    impact: { revpar: `+£${rl}–£${rh} per room night`, occ: `${ol >= 0 ? '+' : '−'}${Math.abs(ol)} to ${oh >= 0 ? '+' : '−'}${Math.abs(oh)} pts`, profpar: `+£${pl}k–£${ph}k over 28 days` },
    intent: directionFor(h) === 'down'
      ? makeIntent('occupancy', Math.max(1, ol), fcst, 'ARR no more than 10% below baseline', 'Next 28 days')
      : makeIntent('rate', Math.max(1, Math.abs(o.delta)), fcst, Math.abs(oh) > 2 ? 'Occupancy no more than 5 pts below baseline' : 'Occupancy no more than 2 pts below baseline', 'Next 28 days'),
    outcome: o.label,
  }
}

/** Route a change submitted by a pricing manager: within thresholds it applies; otherwise the commercial lead decides. */
export function routeSubmitted(c: LogicChange, t: Thresholds): LogicChange {
  return approvalNeed(c, t) === 'none' ? { ...c, status: 'processing' } : { ...c, status: 'pending_cl' }
}

/* --------------------------------- Story ---------------------------------- */

export const journeys = {
  1: {
    title: 'Spot coastal towns falling behind and build a change',
    steps: ['User sees Coastal underperforming', 'User opens Coastal in Workspace', 'User builds a change for the hotels priced above demand'],
  },
  2: {
    title: 'React to Fall Out Boy Concert, North London',
    steps: ['User opens landing page', 'User opens the Fall Out Boy change', 'User approves', 'Commercial lead gets an email', 'Commercial lead approves', '+1 hour: change is live', '+14 days: user confirms the effect'],
  },
} as const
export type Journey = keyof typeof journeys

const pmApproved = { status: 'pending_cl' as LStatus, suggestedBy: 'Priya Shah', pmBy: 'Priya Shah', pmAt: '10:42, Mon 14 Dec', pmReason: 'Event demand' }
const clApproved = { status: 'processing' as LStatus, clBy: 'Alex Whitfield', clAt: '10:51, Mon 14 Dec' }

const clearFilter: AppState['wsFilter'] = { period: 'Feb 2027', q: '', stats: [], tiers: [], countries: [], regions: [], cities: [], segments: [], view: null }

/** The state each story step shows, so presenters can jump to any step. */
export function storyState(journey: Journey, step: number): Partial<AppState> {
  const reset: Partial<AppState> = { journey, jstep: step, email: null, approveOpen: false, clock: 'now', lfilter: 'all', lsort: 'delta', selL: WEMBLEY, selR: WEMBLEY, rfilter: 'all', reviewTab: 'status', builder: false, ruleDraft: null, team: 'london', portfolio: 'whole', thresholds: initialThresholds, tracked: initialTracked, lchanges: initialLogicChanges, reviseOf: null, wsLens: null, wsTab: null, baseline: 'ly', wsMode: 'explore', wsScope: [], wsGroup: [], wsPicked: [], wsFrom: null, wsStance: 0, wsFilter: clearFilter }
  const w = (p: Partial<LogicChange>) => initialLogicChanges.map((c) => (c.id === WEMBLEY ? { ...c, ...p } : c))
  const wLive = w({ ...pmApproved, ...clApproved, status: 'live', liveAt: '11:47, Mon 14 Dec' })
  if (journey === 1) {
    const base = { ...reset, persona: 'pm' as Persona, screen: 'home' as const }
    const opened = { ...base, screen: 'workspace' as const, wsMode: 'explore' as const, wsLens: 'occ' as const, wsFilter: { ...clearFilter, segments: ['Coastal'] } }
    switch (step) {
      case 0: return base
      case 1: return opened
      default: return { ...opened, wsMode: 'rates' as const }
    }
  }
  if (journey === 2) {
    const base = { ...reset, persona: 'pm' as Persona }
    switch (step) {
      case 0: return { ...base, screen: 'home' }
      case 1: return { ...base, screen: 'approvals' }
      case 2: return { ...base, screen: 'approvals', approveOpen: true }
      case 3: return { ...base, screen: 'approvals', lchanges: w(pmApproved), persona: 'cl', email: 'approvals' }
      case 4: return { ...base, screen: 'approvals', lchanges: w(pmApproved), persona: 'cl' }
      case 5: return { ...base, screen: 'changes', selR: WEMBLEY, lchanges: wLive, persona: 'cl', clock: '1h', tracked: { ...initialTracked, [WEMBLEY]: 14 } }
      default: return { ...base, screen: 'home', lchanges: wLive, clock: '14d', tracked: { ...initialTracked, [WEMBLEY]: 14 } }
    }
  }
  return reset
}
