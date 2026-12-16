export type Status = 'Pending' | 'Approved' | 'Released' | 'Loaded' | 'Live' | 'Held' | 'Returned' | 'Rejected'
export type Variant = 'success' | 'warning' | 'destructive' | 'info' | 'brand' | 'neutral'

export interface Change {
  hotel: string
  title: string
  from: string
  to: string
  risk: number
  by: string
  route: string
  status: Status
  checks: [number, string][]
  why: string
  log: [string, string][]
  intended: string
  live: string
  type?: string
  run?: string
  msgs?: number
  origin?: string
}

export interface Strat {
  name: string
  trigger: string
  s: number
  e: number
  scope: string[]
  obj: string
  owner: string
  status: string
  outcome: string
  tier: Code
}

export interface Builder {
  name: string
  owner: string
  trigger: string
  start: string
  end: string
  scope: string
  objective: string
  risk: number
  mix: number
  floor: number
  cap: number
  move: number
}

import { initialLogicChanges, initialLogicHistory, initialRules, initialThresholds, initialTracked, WEMBLEY, type Clock, type Journey, type LogicChange, type Persona, type Rule, type Team, type Thresholds } from './flow'

export interface WsFilter { period: string; q: string; stats: string[]; tiers: string[]; countries?: string[]; segments?: string[]; regions: string[]; cities: string[]; view: string | null }
export interface WsView { id: string; name: string; filter: Omit<WsFilter, 'view'> }

export type Screen = 'home' | 'approvals' | 'logic' | 'estate' | 'workspace' | 'changes' | 'settings' | 'hotel'
/** The comparison the headline figures score. Charts keep both lines. */
export type Baseline = 'ly' | 'fcst'
export type Code = 'XV' | 'V' | 'VR' | 'RV' | 'R' | 'XR' | 'OFF'
export type Sev = 'Urgent' | 'High' | 'Medium' | 'Low'

export interface AppState {
  thread: { name: string } | null
  pv: Record<number, string>
  pdone: Record<number, boolean>
  screen: Screen
  portfolio: string
  persona: Persona
  team: Team
  clock: Clock
  journey: Journey
  jstep: number
  lchanges: LogicChange[]
  selL: string
  lfilter: 'mine' | 'others' | 'tracked' | 'auto' | 'all'
  lsort: 'delta' | 'time'
  thresholds: Thresholds
  tracked: Record<string, number>
  rules: Rule[]
  ruleDraft: Rule | null
  logicHistory: [string, string, string][]
  logicView: 'overview' | 'model'
  email: null | 'approvals' | 'logic'
  approveOpen: boolean
  selR: string
  rfilter: 'all' | 'awaiting' | 'processing' | 'live' | 'returned' | 'tracked'
  reviewTab: 'status' | 'audit'
  wsMode: 'explore' | 'compare' | 'build' | 'rates'
  wsHotel: string
  /** Drill-down path in the Workspace: [] is the whole estate, then country, region, city, hotel. */
  wsScope: string[]
  /** Hotels ticked in the Workspace list. Drives the label on the Build a change button. */
  wsPicked: string[]
  /** Filters on the Workspace hotel list, kept while moving between modes. */
  wsFilter: WsFilter
  /** Saved Workspace views, per user name. */
  wsViews: Record<string, WsView[]>
  /** Hotels a room and rate change starts with. Can be empty: the builder has its own picker. */
  wsGroup: string[]
  wsRisk: number
  /** Risk stance carried from Compare scenarios into Build a change. −2 is firmer, +2 is softer. */
  wsStance: number
  /** Build a change was opened from a chosen scenario, so it starts from that option. */
  wsFrom: 'compare' | null
  /** Which headline metric and flex tab Workspace opens on, set by the user journey. */
  wsLens: 'flex' | 'pace' | 'occ' | 'rev' | 'off' | null
  /** Last year or this year's forecast. Shared by Overview and Workspace. */
  baseline: Baseline
  wsTab: 'anchors' | 'bands' | 'discounts' | null
  wsOption: number
  reviseOf: string | null
  /** Where Back returns to when Workspace was opened from another screen (e.g. Adjust on a Decision). */
  wsReturn: Partial<AppState> | null
  priorityTab: 'attention' | 'resolved'
  chTab: 'changes' | 'outcomes'
  sevFilter: 'All' | Sev
  hotelStrat: Record<number, Code>
  codes: Record<Code, { down: number; up: number }>
  autoT: number
  manualT: number
  spike: boolean
  spikeDone: boolean
  region: string
  hotel: number
  selN: number
  props: Record<string, number>
  nstat: Record<string, string>
  note: string
  changes: Change[]
  selC: number
  cfilter: string
  cq: string
  rulesTab: 'portfolio' | 'strats' | 'params' | 'guard'
  builder: boolean
  strats: Strat[]
  order: number[]
  b: Builder
  outMark: Record<string, 'y' | 'n'>
  tog: Record<number, boolean>
}

export type SetState = (p: Partial<AppState>) => void

export const hotels = [
  { name: 'Premier Inn London Waterloo', region: 'London', occ: 91, adr: 168, d: -6, bar: 52, move: -3, conf: 88, strategy: 'Christmas lead-in', fresh: '12 min', tgt: '+2.4%' },
  { name: 'Premier Inn Edinburgh Princes St', region: 'Scotland', occ: 84, adr: 142, d: 6, bar: 44, move: 5, conf: 76, strategy: 'None', fresh: '12 min', tgt: '+0.8%' },
  { name: 'Premier Inn Manchester Piccadilly', region: 'North', occ: 72, adr: 96, d: 4, bar: 31, move: 3, conf: 64, strategy: 'None', fresh: '31 min', tgt: '−3.2%' },
  { name: 'Premier Inn Birmingham NEC', region: 'Midlands', occ: 88, adr: 118, d: 12, bar: 38, move: 4, conf: 58, strategy: 'NEC exhibition', fresh: '12 min', tgt: '+4.1%' },
  { name: 'Premier Inn Cardiff Bay', region: 'Wales', occ: 79, adr: 104, d: 14, bar: 29, move: 6, conf: 71, strategy: 'None · event not covered', fresh: '12 min', tgt: '−1.0%' },
  { name: 'Premier Inn Brighton Seafront', region: 'South', occ: 66, adr: 112, d: -3, bar: 35, move: -3, conf: 83, strategy: 'None', fresh: '12 min', tgt: '−2.6%' },
]

export const shortName = (n: string) => n.replace('Premier Inn ', '')

export const initialState: AppState = {
  thread: null,
  pv: {},
  pdone: {},
  screen: 'home',
  portfolio: 'whole',
  persona: 'pm',
  team: 'london',
  clock: 'now',
  journey: 1,
  jstep: 0,
  lchanges: initialLogicChanges,
  selL: WEMBLEY,
  lfilter: 'all',
  lsort: 'delta',
  thresholds: initialThresholds,
  tracked: initialTracked,
  rules: initialRules,
  ruleDraft: null,
  logicHistory: initialLogicHistory,
  logicView: 'overview',
  email: null,
  approveOpen: false,
  selR: WEMBLEY,
  rfilter: 'all',
  reviewTab: 'status',
  wsMode: 'explore',
  wsHotel: 'Aberdeen City',
  wsScope: [],
  wsPicked: [],
  wsFilter: { period: 'Feb 2027', q: '', stats: [], tiers: [], countries: ['United Kingdom'], regions: ['London'], cities: [], view: 'my' },
  wsViews: {},
  wsGroup: [],
  wsRisk: 3,
  wsStance: 0,
  wsFrom: null,
  wsLens: null,
  baseline: 'ly',
  wsTab: null,
  wsOption: 2,
  reviseOf: null,
  wsReturn: null,
  priorityTab: 'attention',
  chTab: 'changes',
  sevFilter: 'All',
  hotelStrat: { 0: 'RV', 1: 'VR', 2: 'V', 3: 'VR', 4: 'V', 5: 'VR' },
  codes: { XV: { down: 5, up: 1 }, V: { down: 3, up: 2 }, VR: { down: 2, up: 4 }, RV: { down: 1, up: 6 }, R: { down: 1, up: 7 }, XR: { down: 0, up: 9 }, OFF: { down: 0, up: 0 } },
  autoT: 80,
  manualT: 60,
  spike: false,
  spikeDone: false,
  region: 'All',
  hotel: 0,
  selN: 0,
  props: {},
  nstat: {},
  note: '',
  changes: [
    { hotel: 'Cardiff Bay', title: 'Principality concert · 19–21 Dec', from: '£104 avg', to: '£118 avg', risk: 4, by: 'Tom Reid', route: 'Regional RM Wales', status: 'Pending', checks: [[1, 'Passes rate sheet'], [1, 'Within floors and caps'], [1, 'Anchors and price range previewed'], [1, 'Approver differs from creator']], why: 'Risk level 4, Wales region.', log: [['09:12', 'Submitted by Tom Reid']], intended: '£118', live: '£104' },
    { hotel: 'Edinburgh Princes St', title: 'New Year minimum stay 2 nights', from: '1 night', to: '2 nights', risk: 2, by: 'Aisha Khan', route: 'Regional RM Scotland', status: 'Pending', checks: [[1, 'Passes rate sheet'], [1, 'Within floors and caps'], [1, 'Approver differs from creator']], why: 'Low risk restriction change.', log: [['08:55', 'Submitted by Aisha Khan']], intended: '2 nights', live: '1 night' },
    { hotel: 'London Waterloo', title: 'Christmas rates · 24–26 Dec', from: '£152', to: '£146', risk: 5, by: 'You (John Smith)', route: 'Head of Revenue', status: 'Pending', checks: [[1, 'Passes rate sheet'], [1, 'Within floors and caps'], [0, 'You created this change. Creators cannot approve their own.']], why: 'Risk level 5 needs Head of Revenue.', log: [['08:40', 'Submitted by John Smith']], intended: '£146', live: '£152' },
    { hotel: 'Birmingham NEC', title: 'Exhibition week · 4–7 Dec', from: '£118', to: '£132', risk: 3, by: 'Dan Moss', route: 'Regional RM Midlands', status: 'Pending', checks: [[1, 'Passes rate sheet'], [0, 'Exceeds cap of £130 on 6 Dec. Exception needed.'], [1, 'Approver differs from creator']], why: 'Risk level 3, Midlands region.', log: [['08:47', 'Submitted by Dan Moss']], intended: '£132', live: '£118' },
    { hotel: 'Liverpool Albert Dock', title: 'Midweek rates · 8–12 Dec', from: '£91', to: '£95', risk: 1, by: 'Sara Okafor', route: 'Regional RM North', status: 'Approved', checks: [[1, 'Passes rate sheet'], [1, 'Within floors and caps']], why: 'Low risk.', log: [['08:20', 'Submitted by Sara Okafor'], ['08:34', 'Approved by Regional RM North']], intended: '£95', live: '£91' },
    { hotel: 'Newport', title: 'Weekend rates · 12–14 Dec', from: '£84', to: '£88', risk: 2, by: 'Sara Okafor', route: 'Regional RM Wales', status: 'Released', checks: [[1, 'Passes rate sheet'], [1, 'Within floors and caps']], why: 'Low risk.', log: [['07:50', 'Submitted by Sara Okafor'], ['08:05', 'Approved by Regional RM Wales'], ['08:30', 'Released to Pricing Ops']], intended: '£88', live: '£84' },
    { hotel: 'Manchester Piccadilly', title: 'Midweek discount · 9–11 Dec', from: '£96', to: '£92', risk: 2, by: 'Dan Moss', route: 'Regional RM North', status: 'Held', checks: [[1, 'Passes rate sheet'], [1, 'Within floors and caps']], why: 'Low risk.', log: [['Yesterday', 'Approved by Regional RM North'], ['08:30', 'Held by Pricing Ops: message cap reached']], intended: '£92', live: '£96' },
    { hotel: 'Brighton Seafront', title: 'Weekend rates · 5–7 Dec', from: '£112', to: '£109', risk: 1, by: 'Tom Reid', route: 'Regional RM South', status: 'Live', checks: [[1, 'Passes rate sheet'], [1, 'Within floors and caps']], why: 'Low risk.', log: [['Yesterday', 'Approved by Regional RM South'], ['Yesterday', 'Released to Pricing Ops'], ['07:10', 'Verified live by Pricing Ops']], intended: '£109', live: '£109' },
  ],
  selC: 0,
  cfilter: 'approval',
  cq: '',
  rulesTab: 'portfolio',
  builder: false,
  strats: [
    { name: 'Christmas lead-in', trigger: 'Date', s: 8, e: 24, scope: ['All'], obj: 'Maximise RevPAR', owner: 'Head of Revenue', status: 'Active', outcome: 'Tracking +3.1% RevPAR', tier: 'RV' },
    { name: 'Cardiff concert', trigger: 'Event', s: 19, e: 21, scope: ['Wales'], obj: 'Protect rate', owner: 'Tom Reid', status: 'Active', outcome: 'Pending', tier: 'R' },
    { name: 'Birmingham NEC exhibition', trigger: 'Event', s: 4, e: 7, scope: ['Midlands'], obj: 'Maximise RevPAR', owner: 'Dan Moss', status: 'Active', outcome: 'Pending', tier: 'RV' },
    { name: 'New Year’s Eve London', trigger: 'Date', s: 29, e: 31, scope: ['London'], obj: 'Protect rate', owner: 'John Smith', status: 'Draft', outcome: '—', tier: 'XR' },
    { name: 'Edinburgh New Year', trigger: 'Date', s: 28, e: 31, scope: ['Scotland'], obj: 'Fill rooms', owner: 'Aisha Khan', status: 'Draft', outcome: '—', tier: 'VR' },
  ],
  order: [1, 0, 2, 3, 4],
  b: { name: 'Cardiff concert weekend', owner: 'John Smith', trigger: 'Event', start: '2026-12-19', end: '2026-12-21', scope: 'Wales', objective: 'Protect rate', risk: 4, mix: 1, floor: 89, cap: 189, move: 12 },
  outMark: {},
  tog: { 0: true, 1: true, 2: true, 3: true },
}

export function gate(c: number, auto = 80, manual = 60): [string, Variant] {
  return c >= auto ? ['Auto-eligible', 'success'] : c >= manual ? ['Review', 'warning'] : ['Manual only', 'destructive']
}
export const confColor = (c: number, auto = 80, manual = 60) => (c >= auto ? 'bg-emerald-500' : c >= manual ? 'bg-amber-400' : 'bg-red-400')
export const sgn = (n: number) => (n >= 0 ? '+£' : '−£') + Math.abs(n)
export function riskOf(p: number) {
  const a = Math.abs(p)
  return a < 3 ? 1 : a < 6 ? 2 : a < 10 ? 3 : a < 15 ? 4 : a < 20 ? 5 : 6
}
export const changeGroup = (c: Change) =>
  c.status === 'Pending' ? 'approval' : c.status === 'Live' ? 'live' : ['Returned', 'Rejected'].includes(c.status) ? 'closed' : 'delivery'

export function conflictsList(st: AppState) {
  const L = st.order.map((i) => st.strats[i])
  const out: string[] = []
  for (let i = 0; i < L.length; i++)
    for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]
      if (a.s <= b.e && b.s <= a.e && (a.scope[0] === 'All' || b.scope[0] === 'All' || a.scope.some((x) => b.scope.includes(x))))
        out.push(`${a.name} (priority ${i + 1}) overlaps ${b.name} (priority ${j + 1}), ${Math.max(a.s, b.s)}–${Math.min(a.e, b.e)} Dec. ${a.name} sets the levers.`)
    }
  return out
}

export const outcomes = [
  ['Cardiff concert · Jul', 'Cardiff Bay', '+£16', 'Approved', 'As recommended', '+6.2%'],
  ['NEC Christmas fair', 'Birmingham NEC', '+£12', 'Overridden +£6', 'Local knowledge: exhibitor block', '−2.8%'],
  ['New Year 2025', 'Edinburgh Princes St', '+£22', 'Approved', 'As recommended', '+3.9%'],
  ['Bank holiday', 'Brighton Seafront', '−£4', 'Dismissed', 'Weather forecast changed', '+0.4%'],
  ['Rugby international', 'Cardiff Bay', '+£18', 'Approved', 'As recommended', '−1.1%'],
]

export const similar = [
  { t: 'Cardiff, Principality, Jul 2026', a: 'Recommended +£16 · actioned +£16', b: 'Occupancy 97% vs 94% forecast', c: 'Reasons given: none, accepted' },
  { t: 'Swansea, Liberty Stadium, Oct 2025', a: 'Recommended +£10 · dismissed', b: 'Occupancy 82% vs 71% forecast', c: 'Dismissed: fixture seen as low demand. Rate was too low.' },
]

export interface Param {
  k: string
  h: string
  t: string
  cur: string
  /** Default proposed value: the editable part only. */
  def: string
  /** Fixed unit shown before the input, e.g. BAR. */
  pre?: string
  /** Fixed unit shown after the input, e.g. night(s) or %. */
  suf?: string
  /** When set, the proposed value is chosen from a dropdown. */
  options?: string[]
  by: string
  run: string
  msgs: number
  risk: number
}

/** Full display value for a parameter, combining the edited part with its fixed unit. */
export const paramValue = (p: Param, v: string) => (p.pre ? `${p.pre} ${v}` : p.suf === '%' ? `${v}%` : p.suf ? `${v} ${p.suf}` : v)

export const params: Param[] = [
  { k: 'Volume anchor', h: 'Manchester Piccadilly', t: 'Anchor', cur: 'BAR 79', def: '84', pre: 'BAR', by: 'Commercial Lead, North', run: 'Overnight run', msgs: 120, risk: 3 },
  { k: 'Rate anchor', h: 'Cardiff Bay', t: 'Anchor', cur: 'BAR 29', def: '31', pre: 'BAR', by: 'Commercial Lead, Wales', run: 'Overnight run', msgs: 90, risk: 3 },
  { k: 'Minimum stay', h: 'Edinburgh Princes St', t: 'Restriction', cur: '1 night(s)', def: '2', suf: 'night(s)', by: 'Commercial Lead, Scotland', run: 'Hourly run', msgs: 8, risk: 2 },
  { k: 'Close to bookings', h: 'Cardiff Bay · 19 Dec', t: 'Restriction', cur: 'Open', def: 'Closed', options: ['Open', 'Closed', 'Closed to arrival', 'Closed to departure'], by: 'John Smith', run: 'Hourly run', msgs: 2, risk: 2 },
  { k: 'Max move per run', h: 'Estate', t: 'Limit', cur: '12%', def: '10', suf: '%', by: 'Head of Revenue', run: 'Overnight run', msgs: 0, risk: 5 },
]

export const roles = [
  { role: 'Revenue analyst', n: '12 people', region: 'Own hotels', can: 'Build, comment', lim: 'None', move: '—' },
  { role: 'Revenue manager', n: '28 people', region: 'Region', can: 'Build, approve', lim: 'Risk 1–3', move: '£15 / 10%' },
  { role: 'Regional lead', n: '6 people', region: 'Region', can: 'Approve, set limits', lim: 'Risk 1–4', move: '£25 / 15%' },
  { role: 'Head of Revenue', n: '3 people', region: 'All', can: 'Approve, exceptions', lim: 'Risk 1–6', move: '£40 / 25%' },
  { role: 'Commercial Lead', n: '14 people', region: 'Region', can: 'Request changes, view', lim: 'None', move: '—' },
  { role: 'Pricing Ops', n: '5 people', region: 'All', can: 'Release, verify', lim: 'Delivery only', move: '—' },
]

export const limits = [
  { k: 'Floor, standard double', v: '£59' },
  { k: 'Cap, standard double', v: '£189' },
  { k: 'Max move per run', v: '12%' },
  { k: 'Regional rule sets', v: '8 lists in use' },
]

export const enforceItems = ['Permissions by action', 'Limits on every change', 'Version rules and log every change', 'Regional rule sets applied']

export const mixes = [
  { name: 'Price only', desc: 'Raise rate £8 on peak nights', rev: 98.2, net: 14.2, carry: 'raise the rate' },
  { name: 'Price + length of stay', desc: '£6 lift with 2-night minimum', rev: 97.1, net: 15.8, carry: 'lift the rate and require a 2-night minimum' },
  { name: 'Discount to fill', desc: 'Hold rate, open discount channels', rev: 101.4, net: 13.1, carry: 'hold the rate and open discount channels' },
  { name: 'Hold price, overbook 2%', desc: 'Accept more walk risk', rev: 99.0, net: 14.9, carry: 'hold the rate and overbook by 2%' },
]

export const adaQuestions = [
  { q: 'Why is Cardiff Bay up £14 on 19 Dec?', a: 'Cardiff Bay is suggested at £118, up £14. Booking pace is 33% ahead of the same day last year, the Principality Stadium concert adds about £4.2, and the competitor median is £121. Confidence is 71%, so the change needs review.', src: ['Opera PMS bookings, 12 min ago', 'Events feed: Principality Stadium', 'Comp set median, 11 min ago'] },
  { q: 'Which hotels have low confidence this week?', a: 'Two hotels are below 80%. Birmingham NEC is at 58%, manual only, because exhibitor block bookings are not yet in the demand data. Manchester Piccadilly is at 64% with high price sensitivity midweek.', src: ['Forecast v3.2 confidence scores', 'Data freshness: Manchester 31 min'] },
  { q: 'What changed at Waterloo since Monday?', a: 'Rate on 24–26 Dec moved from £152 to £146 and the weekend minimum stay was removed. Both are in the history with reasons.', src: ['Changes history', 'Pricing Ops hand-over log'] },
]

/* ---------------------------------------------------------------------------
 * Strategy tiers and the exceptions they produce.
 * Tiers run from the most volume-focused (XV) to the most rate-focused (XR).
 * Each tier sets how far the engine may move a hotel on the BAR ladder by
 * itself; anything outside that, or below the auto-accept confidence
 * threshold, is raised as an exception. Off model uses manually entered
 * anchors, so the engine does not move the hotel by itself.
 * ------------------------------------------------------------------------- */
export const codeOrder: Code[] = ['XV', 'V', 'VR', 'RV', 'R', 'XR', 'OFF']
/** Model tiers on the volume-to-rate spectrum; risk level 1–6 maps to these in order. */
export const tierForRisk = (risk: number): Code => codeOrder[Math.max(0, Math.min(5, risk - 1))]
export const codeInfo: Record<Code, { tier: string; label: string; desc: string; when: string }> = {
  XV: { tier: 'XV', label: 'Extreme Volume', desc: 'The most aggressive volume-focused strategy, using the lowest pricing anchors to encourage bookings.', when: 'When demand is particularly weak and the priority is to stimulate bookings and improve occupancy, even at a lower ARR.' },
  V: { tier: 'V', label: 'Volume', desc: 'A volume-focused strategy designed to encourage bookings through competitive pricing.', when: 'When demand is relatively soft and increasing occupancy remains the priority, but less aggressive pricing is required than Extreme Volume.' },
  VR: { tier: 'VR', label: 'Volume-leaning', desc: 'A balanced strategy that favours volume while allowing greater opportunity to achieve higher rates.', when: 'When demand is improving but occupancy remains the primary consideration, with some opportunity to increase ARR without significantly compromising volume.' },
  RV: { tier: 'RV', label: 'Rate-leaning', desc: 'A balanced strategy that favours rate growth while maintaining some focus on occupancy.', when: 'When demand is relatively strong and there is an opportunity to increase ARR, while still maintaining competitive pricing to secure bookings.' },
  R: { tier: 'R', label: 'Rate', desc: 'A rate-focused strategy that prioritises achieving higher room rates over maximising occupancy.', when: 'When demand is strong and the hotel is expected to achieve high occupancy without needing to stimulate additional bookings through lower prices.' },
  XR: { tier: 'XR', label: 'Extreme Rate', desc: 'The most aggressive rate-focused strategy, using the highest pricing anchors to maximise revenue opportunities.', when: 'When demand is exceptionally strong, occupancy is expected to be very high, and there is an opportunity to maximise ARR through higher prices.' },
  OFF: { tier: 'Off model', label: 'Manual Override', desc: 'Allows users to manually enter Volume, Rate and Cap anchor values rather than using model-calculated values.', when: 'When the calculated strategies do not adequately reflect specific trading conditions, exceptional demand or commercial requirements.' },
}
/** Plain-language name. The short codes stay in the data and never appear on screen. */
export const strategyLabel = (c: Code) => (c === 'OFF' ? 'Off model' : codeInfo[c].label)
export const codeName = (c: Code) => strategyLabel(c)

/** A strategy move in the same words Decisions uses. Lower on the ladder is push volume. Higher is push rate. */
export function describeMove(from: Code, to: Code): string {
  if (from === to) return `Stay on ${strategyLabel(from)}`
  const named = `from ${strategyLabel(from)} to ${strategyLabel(to)}`
  const a = codeOrder.indexOf(from)
  const b = codeOrder.indexOf(to)
  if (from === 'OFF' || to === 'OFF' || a < 0 || b < 0) return `Move ${named}`
  return `${b < a ? 'Push volume' : 'Push rate'}, ${named}`
}

/** Rewrites a stored title that still names a move by its code, such as "RV to VR". Repeated pushes collapse to one verb. */
export function plainEvent(text: string): string {
  const named = text
    .replace(/\b(XV|XR|VR|RV|OFF|V|R) to (XV|XR|VR|RV|OFF|V|R)\b/g, (_, from: Code, to: Code) => describeMove(from, to))
    .replace(/, strategy (?=Push |Stay |Move )/g, ', ')
    .replace(/\bstrategy (?=Push |Stay |Move )/g, '')
  const span = 'from [^,]+ to [^,]+'
  const collapse = (verb: 'Push volume' | 'Push rate', source: string) => source.replace(new RegExp(`(?:${verb}, ${span})(?:, ${verb}, ${span})*`, 'g'), (block) => {
    const spans = [...block.matchAll(new RegExp(span, 'g'))].map((m) => m[0])
    return `${verb}, ${spans.join(', ')}`
  })
  return collapse('Push rate', collapse('Push volume', named))
}
export const codeTone: Record<Code, string> = {
  XV: 'bg-sky-100 text-sky-800 border-sky-300',
  V: 'bg-sky-50 text-sky-700 border-sky-200',
  VR: 'bg-teal-50 text-teal-700 border-teal-200',
  RV: 'bg-violet-50 text-violet-700 border-violet-200',
  R: 'bg-amber-50 text-amber-800 border-amber-200',
  XR: 'bg-orange-100 text-orange-800 border-orange-300',
  OFF: 'bg-gray-100 text-gray-700 border-gray-300',
}
export const defaultCodes: AppState['codes'] = { XV: { down: 5, up: 1 }, V: { down: 3, up: 2 }, VR: { down: 2, up: 4 }, RV: { down: 1, up: 6 }, R: { down: 1, up: 7 }, XR: { down: 0, up: 9 }, OFF: { down: 0, up: 0 } }

export type Action = 'spike' | 'hotel' | 'builder' | 'params'
export interface Signal {
  id: string
  hotel: number
  sev: Sev
  scope: string
  t: string
  m: string
  btn: string
  action: Action
  selN?: number
  /** Rule-based signals are always raised, regardless of strategy. */
  rule?: string
}

export const signals: Signal[] = [
  { id: 'cardiff', hotel: 4, sev: 'Urgent', scope: 'Event · Wales', t: 'Demand spike: concert at Principality Stadium, Cardiff, Sat 19 Dec', m: 'Detected 09:41 · searches 2.3× normal · 4 hotels have no event-aware rates', btn: 'Respond to spike', action: 'spike' },
  { id: 'edinburgh-ny', hotel: 1, sev: 'High', scope: 'Demand · Scotland', t: 'Edinburgh New Year selling 22% faster than last year with no strategy', m: 'Sell-out likely by 20 Dec at current rates · Princes St and 2 nearby hotels', btn: 'Set New Year strategy', action: 'builder' },
  { id: 'nec', hotel: 3, sev: 'High', scope: 'Forecast · Midlands', t: 'Birmingham NEC: exhibitor block bookings missing from the forecast', m: 'Demand may be understated by about 10% · group blocks not yet loaded into the demand model', btn: 'Confirm exhibitor demand', action: 'hotel' },
  { id: 'rail', hotel: 0, sev: 'Medium', scope: 'Disruption · London', t: 'Rail strike in London, 22–23 Dec: arrivals forecast down 14%', m: 'Mainline services into Waterloo and Euston affected · late cancellations likely', btn: 'Hold Christmas rates', action: 'hotel', selN: 3 },
  { id: 'edinburgh-cx', hotel: 1, sev: 'Low', scope: 'Cancellations · Scotland', t: 'Edinburgh cancellations at 18% for 26–28 Dec, double the norm', m: 'Overbooking headroom is unused · Princes St could safely hold more rooms on these nights', btn: 'Review overbooking limit', action: 'params', rule: 'Rule: cancellations above 2× norm' },
]

/** Where the strategy lets the engine land on the BAR ladder for a hotel. */
export function ladder(st: AppState, i: number) {
  const h = hotels[i]
  const code = st.hotelStrat[i]
  const lim = st.codes[code]
  const allowed = Math.max(-lim.down, Math.min(lim.up, h.move))
  return { code, lim, want: h.move, allowed, capped: allowed !== h.move, from: h.bar, to: h.bar + allowed, target: h.bar + h.move }
}

/** Why (if at all) a signal is raised as an exception under the current tuning. */
export function evaluate(st: AppState, sig: Signal) {
  const h = hotels[sig.hotel]
  const l = ladder(st, sig.hotel)
  const reasons: string[] = []
  if (sig.rule) reasons.push(sig.rule)
  else {
    const nm = codeInfo[l.code].label
    if (l.code === 'OFF' && l.want !== 0) reasons.push(`Engine suggests ${l.want > 0 ? '+' : '−'}${Math.abs(l.want)} BAR steps · manual anchors are in place, so this needs your decision`)
    else if (l.want > l.lim.up) reasons.push(`Engine wants +${l.want} BAR steps · ${nm} allows up to +${l.lim.up}`)
    else if (l.want < -l.lim.down) reasons.push(`Engine wants −${-l.want} BAR steps · ${nm} allows down to −${l.lim.down}`)
    if (h.conf < st.autoT) reasons.push(`Confidence ${h.conf}% · below ${st.autoT}% auto-accept threshold`)
  }
  return { ...l, conf: h.conf, reasons, raised: reasons.length > 0 }
}

export const sevVariant: Record<Sev, Variant> = { Urgent: 'destructive', High: 'warning', Medium: 'info', Low: 'neutral' }
