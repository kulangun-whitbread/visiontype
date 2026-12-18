import type { Baseline } from './data'
import { hash, type EstateHotel } from './flow'

/* ---------------------------------------------------------------------------
 * Segments, the 3x3x3 trading position and the insight rules.
 * Everything here is example data, derived from each hotel so it stays stable.
 * The rules are written up in docs/insight-rules.md. Keep the two in step.
 * ------------------------------------------------------------------------- */

/* --------------------------------- Segments --------------------------------- */

/** Pre-built location-type segments, from the Commercial Digest. A hotel belongs to exactly one. */
export const segments = ['Central London', 'Inner London', 'Outer London', 'Hub', 'Airports', 'City Centre', 'Cultural', 'Key Town', 'Coastal', 'Adventure', 'Town', 'City Suburb'] as const
export type Segment = (typeof segments)[number]

export const segmentInfo: Record<Segment, string> = {
  'Central London': 'Core London sites: highest rates, heavy event exposure',
  'Inner London': 'Inner London sites outside the core',
  'Outer London': 'Outer London sites, volume-led',
  Hub: 'hub by Premier Inn: compact city-centre rooms',
  Airports: 'Airport sites, mostly one-night stays',
  'City Centre': 'Major regional city centres',
  Cultural: 'Heritage and festival cities',
  'Key Town': 'Larger business towns',
  Coastal: 'Seaside and harbour leisure sites',
  Adventure: 'Countryside, lakes and mountains leisure sites',
  Town: 'Smaller market towns',
  'City Suburb': 'Edge-of-city and out-of-centre sites',
}

const cache = new Map<string, Segment>()
export function segmentOf(h: EstateHotel): Segment {
  const hit = cache.get(h.name)
  if (hit) return hit
  const n = h.name.toLowerCase()
  const city = (h.city ?? '').toLowerCase()
  const any = (re: RegExp) => re.test(n) || re.test(city)
  let s: Segment
  if (any(/airport|heathrow|gatwick|stansted|terminal/)) s = 'Airports'
  else if (n.startsWith('hub')) s = 'Hub'
  else if (h.region === 'London') s = h.name === 'London Wembley Park' ? 'Outer London' : any(/waterloo|king.?s cross|westminster|southwark|tower|victoria|paddington|south bank|county hall|blackfriars|euston|city|holborn|covent|leicester sq|kensington|marylebone|bank/) ? 'Central London' : hash(h.name + 'ldn') % 2 ? 'Inner London' : 'Outer London'
  else if (any(/seafront|beach|\bbay\b|harbour|pier|marina|waterfront|brighton|bournemouth|blackpool|southend|scarborough|torquay|newquay|plymouth|weymouth|margate|eastbourne|skegness|bridlington|portsmouth|southampton|hastings|whitby|llandudno/)) s = 'Coastal'
  else if (any(/national park|lake|loch|highland|snowdon|peak|dales|forest|fort william|windermere|keswick|inverness|glencoe|bala|cairngorm|pitlochry|brecon|exmoor|dartmoor|newquay/)) s = 'Adventure'
  else if (any(/edinburgh|bath|york|oxford|cambridge|canterbury|chester|stratford|salisbury|durham|winchester|lincoln|exeter|dublin|galway|kilkenny/)) s = 'Cultural'
  else if (any(/manchester|leeds|birmingham|glasgow|liverpool|newcastle|bristol|cardiff|nottingham|leicester|sheffield|aberdeen|cork|berlin|hamburg|munich|munchen|cologne|frankfurt|stuttgart|dusseldorf|dresden|hannover|belfast|city centre|city/)) s = 'City Centre'
  else s = (['Key Town', 'Town', 'Town', 'City Suburb'] as const)[hash(h.name + 'seg') % 4]
  cache.set(h.name, s)
  return s
}

/* ------------------------- The 3x3x3 trading position ------------------------ */

export type OccState = 'Ahead' | 'On track' | 'Behind'
export type FlexState = 'Up' | 'Flat' | 'Back'
export type PaceState = 'Gaining' | 'Holding' | 'Falling'

/** How far from last year counts as a move. Below these, a metric is "on track", "flat" or "holding". */
export const bands = { occ: 1, flex: 1, pace: 0.5 }
export const occStateOf = (pts: number): OccState => (pts >= bands.occ ? 'Ahead' : pts <= -bands.occ ? 'Behind' : 'On track')
export const flexStateOf = (pct: number): FlexState => (pct >= bands.flex ? 'Up' : pct <= -bands.flex ? 'Back' : 'Flat')
export const paceStateOf = (pts: number): PaceState => (pts >= bands.pace ? 'Gaining' : pts <= -bands.pace ? 'Falling' : 'Holding')

/**
 * How each segment is trading against last year, loosely following the Commercial Digest: Central London and City Centres
 * are priced up with occupancy behind, Airports and Outer London are volume-led and ahead, Coastal is cutting rate without
 * getting volume back. Added to each hotel's own figures so the segments tell different stories.
 */
const segmentBias: Record<Segment, { occ: number; flex: number; pace: number }> = {
  'Central London': { occ: -2.2, flex: 3.0, pace: -1.0 },
  'Inner London': { occ: -0.5, flex: 1.5, pace: 0.6 },
  'Outer London': { occ: 0.8, flex: 0.3, pace: 0.9 },
  Hub: { occ: 1.0, flex: 1.5, pace: 0.8 },
  Airports: { occ: 1.4, flex: 0.4, pace: 1.0 },
  'City Centre': { occ: -2.6, flex: 2.2, pace: -1.2 },
  Cultural: { occ: -1.6, flex: 2.5, pace: -0.8 },
  'Key Town': { occ: -0.6, flex: -0.3, pace: -0.2 },
  Coastal: { occ: -1.8, flex: -1.6, pace: -0.9 },
  Adventure: { occ: -1.4, flex: 0.5, pace: -0.7 },
  Town: { occ: 0.2, flex: -0.8, pace: 0 },
  'City Suburb': { occ: -0.2, flex: -1.4, pace: 0.1 },
}
const gapBias = (s: Segment) => segmentBias[s].occ * 0.9 + segmentBias[s].flex * 0.5

export interface Trading {
  /** Occupancy vs last year, in points. */
  occYoY: number
  /** Occupancy on the books vs the forecast, in points. */
  occFcst: number
  /** Average flex rate paid vs last year, in %. */
  flexYoY: number
  /** Flex rate vs the forecast flex rate, in %. */
  flexFcst: number
  /** Booking pace (pickup) vs last year, in points. */
  paceYoY: number
  /** Booking pace vs the forecast pace, in points. */
  paceFcst: number
  occState: OccState
  flexState: FlexState
  paceState: PaceState
  /** Forecast occupancy %. */
  fcst: number
  /** RevPAR vs plan, in %. */
  gap: number
  /** Share of site nights by pricing failure state, %. */
  over: number
  correct: number
  under: number
  /** Share of site nights stalled by OTA restrictions, %. */
  stall: number
  /** Share of room nights sold on discounted rates, %. */
  disc: number
  /** Revenue vs forecast, in £ thousands. */
  revK: number
  /** Revenue vs forecast, in %. Follows RevPAR vs plan for the same hotels. */
  revPct: number
  /** Revenue vs last year, in £ thousands. */
  revLyK: number
  /** Revenue vs last year, in %. */
  revLyPct: number
  revState: OccState
  /** Share of hotels adjusted off the model. For one hotel, 100 or 0. */
  offPct: number
  /** Hotels (or the one hotel) adjusted on the volume anchor. */
  offVolume: number
  /** Hotels (or the one hotel) adjusted on the rate anchor. */
  offRate: number
}

const r1 = (n: number) => Math.round(n * 10) / 10
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const noise = (h: EstateHotel, k: string, span: number) => ((hash(h.name + k) % 1000) / 1000 - 0.5) * span

/** Notional room nights behind the revenue figure: 80 rooms across a 28-night view. */
const REV_ROOM_NIGHTS = 80 * 28

/** A hotel is adjusted on volume or on rate, never both. About 3 in 8 sit off the model, mostly on volume. */
export function offModelOf(h: EstateHotel) {
  const roll = hash(h.name + 'off') % 13
  return { volume: roll < 4, rate: roll === 4 }
}

const memo = new Map<string, Trading>()
function hotelTrading(h: EstateHotel): Trading {
  const hit = memo.get(h.name)
  if (hit) return hit
  const b = segmentBias[segmentOf(h)]
  let occYoY = r1(h.gap * 0.4 + noise(h, 'oy', 3) + b.occ)
  let flexYoY = r1(h.premium * 0.25 + noise(h, 'fx', 6) + 0.5 + b.flex)
  let paceYoY = r1(occYoY * 0.5 + noise(h, 'pc', 3) + b.pace * 0.5)
  // The Aberdeen story: rate has been cut, but demand has not come back.
  if (h.name === 'Aberdeen City') { occYoY = -6.8; flexYoY = -3.2; paceYoY = -4.1 }
  // The Birmingham NEC story: rate drifting down, demand soft, and OTA restrictions holding back pickup.
  if (h.name === 'Birmingham NEC') { occYoY = -3.4; flexYoY = -2.6; paceYoY = -2.2 }
  const over = clamp(Math.round(7 + Math.max(0, flexYoY) * 1.6 + Math.max(0, -occYoY) * 0.8 + noise(h, 'ov', 4)), 2, 40)
  const under = clamp(Math.round(9 + Math.max(0, occYoY) * 2 + Math.max(0, -flexYoY) * (occYoY >= 0 ? 1.5 : 0.2) + noise(h, 'un', 4)), 2, 45)
  const off = offModelOf(h)
  const revPct = h.gap
  const occFcst = r1(clamp(h.gap * 0.22 + noise(h, 'of', 2.4), -9, 8))
  const flexFcst = r1(clamp(-flexYoY * 0.45 + noise(h, 'ff', 2.2), -9, 9))
  const paceFcst = r1(clamp(-paceYoY * 0.55 + noise(h, 'pf', 1.8), -7, 7))
  const revLyPct = r1(clamp(1.6 + occYoY * 0.25 + noise(h, 'rl', 1.4), -9, 9))
  const revLyK = r1((h.revpar * REV_ROOM_NIGHTS * revLyPct) / 100 / 1000)
  const t: Trading = {
    occYoY, occFcst, flexYoY, flexFcst, paceYoY, paceFcst,
    occState: occStateOf(occYoY), flexState: flexStateOf(flexYoY), paceState: paceStateOf(paceYoY),
    fcst: h.occ, gap: h.gap,
    over, under, correct: 100 - over - under,
    stall: h.name === 'Birmingham NEC' ? 17 : clamp(Math.round(7 + noise(h, 'st', 10) + (h.occ >= 88 ? 4 : 0)), 1, 28),
    disc: clamp(Math.round(24 + noise(h, 'dc', 20) + Math.max(0, -flexYoY) * 1.5), 8, 55),
    revPct, revK: r1((h.revpar * REV_ROOM_NIGHTS * revPct) / 100 / 1000), revLyPct, revLyK, revState: occStateOf(revPct),
    offVolume: off.volume ? 1 : 0, offRate: off.rate ? 1 : 0, offPct: off.volume || off.rate ? 100 : 0,
  }
  memo.set(h.name, t)
  return t
}

/** The trading position of one hotel, or the average of a group. */
export function tradingFor(hs: EstateHotel[]): Trading {
  if (hs.length === 1) return hotelTrading(hs[0])
  const ts = hs.map(hotelTrading)
  const avg = (f: (t: Trading) => number) => (ts.length ? ts.reduce((a, t) => a + f(t), 0) / ts.length : 0)
  const occYoY = r1(avg((t) => t.occYoY)), flexYoY = r1(avg((t) => t.flexYoY)), paceYoY = r1(avg((t) => t.paceYoY))
  const occFcst = r1(avg((t) => t.occFcst)), flexFcst = r1(avg((t) => t.flexFcst)), paceFcst = r1(avg((t) => t.paceFcst))
  const revLyPct = r1(avg((t) => t.revLyPct))
  const over = Math.round(avg((t) => t.over)), under = Math.round(avg((t) => t.under))
  const gap = r1(hs.reduce((a, h) => a + h.gap + gapBias(segmentOf(h)), 0) / (hs.length || 1))
  const offVolume = ts.reduce((a, t) => a + t.offVolume, 0)
  const offRate = ts.reduce((a, t) => a + t.offRate, 0)
  const adjusted = ts.filter((t) => t.offVolume || t.offRate).length
  return {
    occYoY, occFcst, flexYoY, flexFcst, paceYoY, paceFcst,
    occState: occStateOf(occYoY), flexState: flexStateOf(flexYoY), paceState: paceStateOf(paceYoY),
    fcst: Math.round(avg((t) => t.fcst)), gap,
    over, under, correct: 100 - over - under,
    stall: Math.round(avg((t) => t.stall)), disc: Math.round(avg((t) => t.disc)),
    revPct: gap, revK: r1(ts.reduce((a, t) => a + t.revK, 0)), revLyPct, revLyK: r1(ts.reduce((a, t) => a + t.revLyK, 0)), revState: occStateOf(gap),
    offVolume, offRate, offPct: ts.length ? Math.round((adjusted / ts.length) * 100) : 0,
  }
}

export interface SegmentRow { segment: Segment; hotels: EstateHotel[]; t: Trading }
/** Every segment present in a set of hotels, worst RevPAR vs plan first. */
export function segmentRows(pool: EstateHotel[]): SegmentRow[] {
  return segments
    .map((segment) => { const hotels = pool.filter((h) => segmentOf(h) === segment); return { segment, hotels, t: tradingFor(hotels) } })
    .filter((r) => r.hotels.length > 0)
    .sort((a, b) => a.t.gap - b.t.gap)
}

/** The gap the headline, the table column and the chart key are scoring. */
export function scored(t: Trading, baseline: Baseline = 'ly') {
  const ly = baseline !== 'fcst'
  return {
    ly,
    vs: ly ? 'vs last year' : 'vs forecast',
    occ: ly ? t.occYoY : t.occFcst,
    flex: ly ? t.flexYoY : t.flexFcst,
    pace: ly ? t.paceYoY : t.paceFcst,
    revK: ly ? t.revLyK : t.revK,
    revPct: ly ? t.revLyPct : t.revPct,
  }
}

export const fmtPts = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)} pts`
export const fmtPct = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}%`
/** Revenue gap in £ thousands, as £0.38m or £12k. */
export const fmtRev = (thousands: number) => {
  const sign = thousands >= 0 ? '+' : '−'
  const abs = Math.abs(thousands)
  if (abs >= 1000) return `${sign}£${(abs / 1000).toFixed(2)}m`
  if (abs >= 10) return `${sign}£${Math.round(abs)}k`
  return `${sign}£${abs.toFixed(1)}k`
}

/* ------------------------------- Insight rules ------------------------------- */

export type Lens = 'occ' | 'flex' | 'pace' | 'rev' | 'off'
export interface Rule {
  id: string
  title: string
  /** The condition, in plain English, shown on the card. */
  when: string
  /** What we recommend. */
  then: string
  /** Where the user goes next: build a change, or simulate a scenario first. */
  action: 'build' | 'simulate'
  /** Which headline metric to open to see the evidence. */
  lens: Lens
  /** Other metrics where this recommendation is also relevant. */
  also?: Lens[]
  /** Higher is more urgent. */
  sev: 1 | 2 | 3
  /** Spill is demand sold too cheap. Spoil is rooms left empty because the rate is too high. */
  focus?: 'Spill' | 'Spoil'
  test: (t: Trading) => boolean
}

export const OTA_STALL_MIN = 14
export const OTA_OCC_LINE = 90
export const DISCOUNT_MAX = 35
export const CORRECT_MIN = 60

export const rules: Rule[] = [
  {
    id: 'IR1', sev: 3, focus: 'Spoil', action: 'build', lens: 'flex', also: ['rev', 'off'],
    title: 'Rate is down but demand has not responded',
    when: `Flex rate is back, occupancy is behind and pace is not gaining`,
    then: 'Rate cuts are not buying volume. Review the price anchors: check for off-model anchors holding rates down, then reset the anchors.',
    test: (t) => t.flexState === 'Back' && t.occState === 'Behind' && t.paceState !== 'Gaining',
  },
  {
    id: 'IR2', sev: 3, focus: 'Spoil', action: 'build', lens: 'flex', also: ['occ', 'rev'],
    title: 'Priced above current demand',
    when: 'Flex rate is up, occupancy is behind and pace is falling',
    then: 'Invest on the soft site nights (weekends and short lead first) with targeted anchor reductions, not broad discounting.',
    test: (t) => t.flexState === 'Up' && t.occState === 'Behind' && t.paceState === 'Falling',
  },
  {
    id: 'IR3', sev: 2, focus: 'Spill', action: 'build', lens: 'flex',
    title: 'Strong demand, rate not keeping up',
    when: 'Occupancy is ahead, pace is gaining and flex rate is not up',
    then: 'Raise anchors on qualifying site nights to avoid spilling demand at a low rate.',
    test: (t) => t.occState === 'Ahead' && t.paceState === 'Gaining' && t.flexState !== 'Up',
  },
  {
    id: 'IR4', sev: 2, focus: 'Spoil', action: 'build', lens: 'pace', also: ['occ'],
    title: 'OTA restrictions may be holding demand back',
    when: `Occupancy is behind or pace is falling, forecast is under ${OTA_OCC_LINE}% and ${OTA_STALL_MIN}%+ of site nights are stalled`,
    then: 'Open up to OTAs on the stalled nights: relax share caps and minimum length of stay, then watch cancellations.',
    test: (t) => (t.occState === 'Behind' || t.paceState === 'Falling') && t.fcst < OTA_OCC_LINE && t.stall >= OTA_STALL_MIN,
  },
  {
    id: 'IR5', sev: 1, focus: 'Spill', action: 'build', lens: 'pace',
    title: 'Protect rate at high occupancy',
    when: `Occupancy is ahead and forecast is ${OTA_OCC_LINE}%+`,
    then: 'Keep OTA restrictions in place so direct and higher-rate demand can fill the remaining rooms.',
    test: (t) => t.occState === 'Ahead' && t.fcst >= OTA_OCC_LINE,
  },
  {
    id: 'IR6', sev: 2, focus: 'Spill', action: 'build', lens: 'flex', also: ['rev'],
    title: 'Discounting is diluting rate',
    when: `Occupancy is not behind, flex rate is back and over ${DISCOUNT_MAX}% of room nights are on discounted rates`,
    then: 'Tighten the discount model: close the lowest discount class and shorten promotion windows.',
    test: (t) => t.occState !== 'Behind' && t.flexState === 'Back' && t.disc > DISCOUNT_MAX,
  },
  {
    id: 'IR7', sev: 2, action: 'simulate', lens: 'occ',
    title: 'Price does not look like the problem',
    when: `Occupancy is behind, pace is falling, flex rate is flat and ${CORRECT_MIN}%+ of site nights are priced correctly`,
    then: 'Anchors, price bands and discounts look healthy, so test how a more or less aggressive strategy would change occupancy, pace and RevPAR.',
    test: (t) => t.occState === 'Behind' && t.paceState === 'Falling' && t.flexState === 'Flat' && t.correct >= CORRECT_MIN,
  },
  {
    id: 'IR8', sev: 1, action: 'simulate', lens: 'pace',
    title: 'Pickup is slowing',
    when: 'Occupancy is on track or ahead, but pace is falling',
    then: 'Check pace by channel for the cause (promotion pull-forward, OTA stalls), then test a firmer or softer strategy.',
    test: (t) => t.occState !== 'Behind' && t.paceState === 'Falling',
  },
]

export interface Insight {
  rule: Rule
  /** Hotels in the view that meet the rule. */
  hotels: EstateHotel[]
  /** Their average position. */
  t: Trading
}

/** Hotels whose flex rate is up while occupancy is behind and pace is falling. */
export function hotelsPricedAboveDemand(hs: EstateHotel[]): EstateHotel[] {
  const rule = rules.find((r) => r.id === 'IR2')!
  return hs.filter((h) => rule.test(hotelTrading(h)))
}

/** Runs every rule against each hotel, then groups the hits by rule, most urgent first. */
export function insightsFor(hs: EstateHotel[]): Insight[] {
  return rules
    .map((rule) => { const hit = hs.filter((h) => rule.test(hotelTrading(h))); return { rule, hotels: hit, t: tradingFor(hit.length ? hit : hs) } })
    .filter((i) => i.hotels.length > 0)
    .sort((a, b) => b.rule.sev - a.rule.sev || b.hotels.length - a.hotels.length)
}

/* ------------------------------ Drill-down data ------------------------------ */

export interface Drill {
  anchors: { label: string; now: number; ly: number; off: boolean }[]
  bands: { label: string; share: number; over: number; correct: number; under: number }[]
  discounts: { label: string; share: number; vsFlex: number; shareYoY: number }[]
  dow: { d: string; occ: number; flex: number }[]
  /** Occupancy and rate contributions. They sum to revenue vs forecast. */
  revenue: { label: string; note: string; money: number }[]
}

/**
 * Share of rooms by channel, last year and this year.
 * Pace is this year's share minus last year's. TMC is a travel management company, so it sits under Other, not OTAs.
 * Group shares are the sum of their channels, so they are not stored here.
 */
export const paceByChannel: { name: string; channels: { name: string; ly: number; ty: number }[] }[] = [
  {
    name: 'Direct',
    channels: [
      { name: 'PI Direct Website', ly: 35.0, ty: 38.0 },
      { name: 'PI Direct App', ly: 11.5, ty: 12.0 },
      { name: 'PI Business', ly: 7.7, ty: 8.0 },
      { name: 'CCC', ly: 6.3, ty: 6.0 },
      { name: 'Front Desk/Other', ly: 4.1, ty: 4.0 },
    ],
  },
  {
    name: 'OTAs',
    channels: [
      { name: 'Booking.com', ly: 12.6, ty: 10.0 },
      { name: 'Expedia', ly: 10.8, ty: 9.0 },
      { name: 'Other OTA', ly: 1.9, ty: 3.0 },
    ],
  },
  {
    name: 'Other',
    channels: [
      { name: 'Groups', ly: 5.2, ty: 5.0 },
      { name: 'TMC', ly: 2.8, ty: 3.0 },
      { name: 'Offline', ly: 2.1, ty: 2.0 },
    ],
  },
]

/** Example breakdowns behind the three headline metrics, for one hotel or a group. */
export function drillFor(seed: string, t: Trading): Drill {
  const r = (k: string, span: number) => ((hash(seed + k) % 1000) / 1000 - 0.5) * span
  const vol = 24 + (hash(seed) % 10)
  const step = (k: string) => Math.round(t.flexYoY * 0.6 + r(k, 3))
  const anchors = [
    { label: 'Low anchor (Volume)', now: vol, ly: vol - step('a1'), off: hash(seed + 'o1') % 4 === 0 },
    { label: 'Mid anchor (Rate)', now: vol + 10, ly: vol + 10 - step('a2'), off: hash(seed + 'o2') % 3 === 0 },
    { label: 'High anchor (Cap)', now: vol + 26, ly: vol + 26 - step('a3'), off: hash(seed + 'o3') % 5 === 0 },
  ]
  const shares = [12, 28, 38, 22]
  const bands = ['Bands 1–3 (lowest)', 'Bands 4–6', 'Bands 7–9', 'Bands 10–12 (highest)'].map((label, i) => {
    const over = clamp(Math.round(t.over * [0.5, 0.8, 1.2, 1.5][i]), 1, 60)
    const under = clamp(Math.round(t.under * [1.3, 1.1, 0.9, 0.6][i]), 1, 60)
    return { label, share: shares[i], over, under, correct: 100 - over - under }
  })
  const w = [0.35, 0.25, 0.2, 0.2]
  const discounts = [['Advance purchase', -12], ['Non-Flex', -8], ['Offers and promotions', -15], ['Free Breakfast promotion', -22]].map(([label, vs], i) => ({
    label: label as string,
    share: Math.round(t.disc * w[i]),
    vsFlex: (vs as number) + Math.round(r('dv' + i, 4)),
    shareYoY: r1(-t.flexYoY * 0.3 + r('dy' + i, 3)),
  }))
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const dow = days.map((d, i) => ({
    d,
    occ: r1(t.occYoY + [0.3, 0.4, 0.3, -0.3, -1.1, -1.2, 0.8][i] + r('do' + d, 1.6)),
    flex: r1(t.flexYoY + [0.3, 0.6, 0.6, 0.2, -0.4, -0.5, 0.4][i] + r('df' + d, 1.6)),
  }))
  const share = clamp(0.58 + r('rev', 0.24), 0.35, 0.8)
  const sign = t.revK < 0 ? -1 : 1
  const abs = Math.abs(t.revK)
  const net = abs >= 1000 ? sign * Math.round(abs / 10) * 10 : abs >= 10 ? sign * Math.round(abs) : r1(t.revK)
  const occPart = abs >= 10 ? Math.round(net * share) : r1(net * share)
  const revenue = [
    { label: 'Occupancy vs forecast', note: fmtPts(t.occYoY), money: occPart },
  ]
  return { anchors, bands, discounts, dow, revenue }
}

function spread(total: number, n: number, seed: string) {
  const weights = Array.from({ length: n }, (_, i) => (hash(seed + i) % 9) + 1)
  const sum = weights.reduce((a, b) => a + b, 0)
  const out = weights.map((w) => Math.floor((total * w) / sum))
  let left = total - out.reduce((a, b) => a + b, 0)
  const order = weights.map((_, i) => i).sort((a, b) => weights[b] - weights[a])
  for (let i = 0; left > 0; i++, left--) out[order[i % n]]++
  return out
}

const OFF_WEEKS = ['w/c 7 Dec', 'w/c 14 Dec', 'w/c 21 Dec', 'w/c 28 Dec', 'w/c 4 Jan', 'w/c 11 Jan']

/** Volume and rate adjustments spread across the coming weeks. Totals match the headline. */
export function offWeeks(seed: string, volume: number, rate: number) {
  const vol = spread(volume, OFF_WEEKS.length, seed + 'ov')
  const rt = spread(rate, OFF_WEEKS.length, seed + 'or')
  return OFF_WEEKS.map((label, i) => ({ label, volume: vol[i], rate: rt[i] })).filter((w) => w.volume || w.rate)
}

