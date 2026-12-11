import type { Code } from './data'
import { roomRows, tierOf, type EstateHotel } from './flow'
import { flexStateOf, occStateOf, paceStateOf, tradingFor, type Trading } from './insights'

/**
 * A rough what-if for a change being built. It is illustrative: it stands in for the price response model.
 * Moving a strategy tier one level towards volume lowers rate and lifts occupancy and pace; moving towards rate does the opposite.
 */

/** Left to right as shown in the builder: rate-led to volume-led. */
export const tierRow: Code[] = ['XR', 'R', 'RV', 'VR', 'V', 'XV']

export type Discount = 'keep' | 'tighten' | 'loosen'
export const discountLabel: Record<Discount, string> = { keep: 'No change', tighten: 'Tighten discounts', loosen: 'Loosen discounts' }

/** Effect of one level towards volume, and of a £ rate change, on rate, occupancy and pace. */
const PER_STEP = { rate: -3.5, occ: 1.7, pace: 1.1 }
const PER_RATE_PCT = { occ: -0.55, pace: -0.4 }
const PER_DISCOUNT = { tighten: { rate: 0.9, occ: -0.5, pace: -0.3 }, loosen: { rate: -0.9, occ: 0.5, pace: 0.3 } }

export type Moves = Partial<Record<Code, number>>

export function mixOf(hotels: EstateHotel[]): { code: Code; hotels: EstateHotel[] }[] {
  return tierRow.map((code) => ({ code, hotels: hotels.filter((h) => tierOf(h) === code) })).filter((m) => m.hotels.length > 0)
}

const clampIdx = (i: number) => Math.max(0, Math.min(tierRow.length - 1, i))
/** How far a group can move left and right before it runs out of tiers. */
export const moveRange = (code: Code): [number, number] => [-tierRow.indexOf(code), tierRow.length - 1 - tierRow.indexOf(code)]
export const targetOf = (code: Code, steps: number): Code => tierRow[clampIdx(Math.round(tierRow.indexOf(code) + steps))] ?? code

export interface Inputs {
  moves: Moves
  /** £ change to the rate per night, on top of any tier move. */
  amount: number
  discount: Discount
  /** Share of the hotel's rooms, channels and nights this change touches, 0..1. */
  rooms: Set<string>
  channelShare: number
  dayShare: number
  /** Average rate of the chosen cells, used to turn £ into %. */
  avgRate: (h: EstateHotel) => number
}

export interface HotelResult {
  h: EstateHotel
  from: Code
  to: Code
  steps: number
  /** Net effect on flex rate (%), occupancy (pts) and pace (pts) once coverage is applied. */
  rate: number
  /** Rate change on the chosen room and rate cells, before room coverage is applied (%). */
  rateCell: number
  occ: number
  pace: number
  before: Trading
  after: Trading
  revparNow: number
  revparNew: number
  occNow: number
  occNew: number
  arrNow: number
  arrNew: number
}

export function resultFor(h: EstateHotel, i: Inputs): HotelResult {
  const from = tierOf(h)
  const steps = i.moves[from] ?? 0
  const [lo, hi] = moveRange(from)
  const real = Math.max(lo, Math.min(hi, steps))
  const to = targetOf(from, real)
  const cur = i.avgRate(h)
  const pct = cur ? (i.amount / cur) * 100 : 0
  const d = i.discount === 'keep' ? { rate: 0, occ: 0, pace: 0 } : PER_DISCOUNT[i.discount]
  const rate0 = PER_STEP.rate * real + pct + d.rate
  const occ0 = PER_STEP.occ * real + PER_RATE_PCT.occ * pct + d.occ
  const pace0 = PER_STEP.pace * real + PER_RATE_PCT.pace * pct + d.pace
  const roomShare = [...i.rooms].reduce((a, r) => a + (roomRows(h).find((x) => x.room === r)?.share ?? 0), 0) / 100
  const k = roomShare * i.channelShare * i.dayShare
  const rate = rate0 * k, occ = occ0 * k, pace = pace0 * k
  const before = tradingFor([h])
  const occYoY = before.occYoY + occ, flexYoY = before.flexYoY + rate, paceYoY = before.paceYoY + pace
  const after: Trading = { ...before, occYoY, flexYoY, paceYoY, occState: occStateOf(occYoY), flexState: flexStateOf(flexYoY), paceState: paceStateOf(paceYoY) }
  const occNew = Math.max(0, Math.min(100, h.occ + occ))
  const revparNew = h.revpar * (1 + rate / 100) * (occNew / Math.max(h.occ, 1))
  return { h, from, to, steps: real, rate, rateCell: rate0 * i.channelShare * i.dayShare, occ, pace, before, after, revparNow: h.revpar, revparNew, occNow: h.occ, occNew, arrNow: h.arr, arrNew: h.arr * (1 + rate / 100) }
}

export interface Summary {
  n: number
  revpar: [number, number]
  occ: [number, number]
  arr: [number, number]
  /** Position against last year, averaged over the hotels. */
  before: Trading
  after: Trading
  rate: number
}

export function summarise(rs: HotelResult[]): Summary {
  const n = rs.length || 1
  const avg = (f: (r: HotelResult) => number) => rs.reduce((a, r) => a + f(r), 0) / n
  const hs = rs.map((r) => r.h)
  const before = rs.length ? tradingFor(hs) : (undefined as unknown as Trading)
  const occYoY = rs.length ? before.occYoY + avg((r) => r.occ) : 0
  const flexYoY = rs.length ? before.flexYoY + avg((r) => r.rate) : 0
  const paceYoY = rs.length ? before.paceYoY + avg((r) => r.pace) : 0
  return {
    n: rs.length,
    revpar: [avg((r) => r.revparNow), avg((r) => r.revparNew)],
    occ: [avg((r) => r.occNow), avg((r) => r.occNew)],
    arr: [avg((r) => r.arrNow), avg((r) => r.arrNew)],
    before,
    after: rs.length ? { ...before, occYoY, flexYoY, paceYoY, occState: occStateOf(occYoY), flexState: flexStateOf(flexYoY), paceState: paceStateOf(paceYoY) } : before,
    rate: avg((r) => r.rate),
  }
}

export interface Check { id: string; level: 'contradiction' | 'warning' | 'fit'; title: string; detail: string; hotels: string[] }

/** Looks for changes that fight the hotel's own trading position. */
export function checksFor(rs: HotelResult[], discount: Discount): Check[] {
  const out: Check[] = []
  const add = (id: string, level: Check['level'], title: string, detail: string, pick: (r: HotelResult) => boolean) => {
    const hit = rs.filter(pick)
    if (hit.length) out.push({ id, level, title, detail, hotels: hit.map((r) => r.h.name) })
  }
  add('C1', 'contradiction', 'Ahead on occupancy, but rate would go back', 'If occupancy is ahead, flex rate should be at least flat. Hold the move, or move fewer levels towards volume.', (r) => r.before.occState === 'Ahead' && r.after.flexState === 'Back')
  add('C2', 'contradiction', 'Raising rate while demand is soft', 'Occupancy is behind and pace is falling, yet this raises rate. Expect pickup to slow further.', (r) => r.before.occState === 'Behind' && r.before.paceState === 'Falling' && r.rate > 0.5)
  add('C3', 'contradiction', 'Loosening discounts while flex rate is already back', 'More discounting will dilute rate further. Tighten the discount model instead.', (r) => discount === 'loosen' && r.before.flexState === 'Back')
  add('C4', 'warning', 'Moving to volume with the hotel nearly full', 'Forecast occupancy is 90% or more. Giving up rate here is unlikely to win extra rooms.', (r) => r.steps > 0 && r.h.occ >= 90)
  add('C5', 'warning', 'Hotel ends up behind on both rate and occupancy', 'After this change flex rate is back and occupancy is still behind. Review the anchors before moving tiers.', (r) => r.after.flexState === 'Back' && r.after.occState === 'Behind' && (r.rate !== 0 || r.occ !== 0))
  add('F1', 'fit', 'Lower rate supports soft demand', 'Occupancy is behind and this lowers rate, which is the direction the insight points to.', (r) => r.before.occState === 'Behind' && r.rate < -0.5 && r.after.flexState !== 'Back')
  add('F2', 'fit', 'Higher rate fits strong demand', 'Occupancy is ahead and this raises rate, so demand is not spilled at a low rate.', (r) => r.before.occState === 'Ahead' && r.rate > 0.5)
  return out
}

export interface Risk { score: number; band: 'Low' | 'Medium' | 'High'; reasons: string[] }

/** One number for how risky the change is: size of the move, reach, and how many hotels it fights. */
export function riskFor(rs: HotelResult[], checks: Check[], withdraw: boolean): Risk {
  const n = rs.length || 1
  const reasons: string[] = []
  const size = Math.min(34, (rs.reduce((a, r) => a + Math.abs(r.steps), 0) / n) * 12)
  const rate = Math.min(26, Math.abs(rs.reduce((a, r) => a + r.rate, 0) / n) * 5)
  const reach = rs.length > 50 ? 14 : rs.length > 12 ? 8 : rs.length > 1 ? 3 : 0
  const bad = new Set(checks.filter((c) => c.level === 'contradiction').flatMap((c) => c.hotels)).size
  const warn = new Set(checks.filter((c) => c.level === 'warning').flatMap((c) => c.hotels)).size
  const conflict = Math.min(36, (bad / n) * 40 + (warn / n) * 12)
  const pull = withdraw ? 25 : 0
  if (size > 12) reasons.push('Large tier moves')
  if (rate > 10) reasons.push('Big change to rate')
  if (reach >= 8) reasons.push(`Reaches ${rs.length} hotels`)
  if (bad) reasons.push(`${bad} ${bad === 1 ? 'hotel' : 'hotels'} in conflict with their trading position`)
  if (pull) reasons.push('Withdraws hotels from sale')
  const score = Math.round(Math.min(100, size + rate + reach + conflict + pull))
  return { score, band: score < 30 ? 'Low' : score < 60 ? 'Medium' : 'High', reasons }
}
