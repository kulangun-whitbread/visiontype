/**
 * Dummy data, replace with client examples.
 *
 * A site night is one hotel on one night. The window below is an assumption to confirm with Whitbread.
 * These figures are fixed. The threshold placeholders are not used to calculate them.
 *
 * The hotels in this file add up to 841. That does not match the 932 hotels on the Metrics card.
 * Outer London, Airports and Hub are not in this dummy set. Do not change the Metrics card to close the gap.
 */

/** Next 28 nights. Assumption, to confirm with Whitbread. */
export const SITE_NIGHT_WINDOW = 28

/**
 * Placeholders, to confirm with Whitbread. Not used to calculate anything yet.
 * Occupancy is ahead or behind at ±2.0 pts, flex rate at ±1.0%, and pace is falling at −1.0 pt or worse.
 */
export const segmentStateThresholds = {
  occupancyPts: 2.0,
  flexRatePct: 1.0,
  paceFallingPts: -1.0,
} as const

export type DummyGroupId = 'c1' | 'c2' | 'c3' | 'issue' | 'consistent'

export interface DummyGroup {
  id: DummyGroupId
  siteNights: number
  /** Omitted for the consistent remainder, which has no hotel list. */
  hotels?: number
  /** The first names to show. The rest of the hotel count is filled from the segment. */
  names?: string[]
}

export interface DummySegment {
  hotels: number
  /** Share of site nights in contradictions 1 to 3. Null when there are none. */
  sharePct: number | null
  /** Movement versus last week. Null when there are no contradictions. */
  trend: { dir: 'up' | 'down'; pct: number } | null
  groups: DummyGroup[]
}

export const segmentDummy: Record<string, DummySegment> = {
  Coastal: {
    hotels: 68,
    sharePct: 27,
    trend: { dir: 'down', pct: 8 },
    groups: [
      { id: 'c1', siteNights: 410, hotels: 32, names: ['Swansea Waterfront', 'Brighton Seafront', 'Bedford Priory Marina'] },
      { id: 'c2', siteNights: 96, hotels: 9, names: ['Southampton West Quay', 'Hartlepool Marina', 'Eastbourne Polegate'] },
      { id: 'c3', siteNights: 12, hotels: 1, names: ['Blackpool North Pier'] },
      { id: 'issue', siteNights: 150, hotels: 5, names: ['Cardiff Bay', 'Bournemouth Central', 'Weymouth'] },
      { id: 'consistent', siteNights: 1236 },
    ],
  },
  'Central London': {
    hotels: 24,
    sharePct: 23,
    trend: { dir: 'up', pct: 5 },
    groups: [
      { id: 'c2', siteNights: 120, hotels: 4, names: ['London Waterloo', 'London Tower Hill', 'London Kings Cross'] },
      { id: 'c3', siteNights: 35, hotels: 2, names: ['London Leicester Square', 'London Southwark'] },
      { id: 'issue', siteNights: 40, hotels: 2, names: ['London Euston', 'London Blackfriars'] },
      { id: 'consistent', siteNights: 477 },
    ],
  },
  Adventure: {
    hotels: 13,
    sharePct: 16,
    trend: { dir: 'down', pct: 12 },
    groups: [
      { id: 'c1', siteNights: 40, hotels: 3, names: ['Windermere Lakeside', 'Keswick Derwent', 'Bala Lake'] },
      { id: 'c2', siteNights: 18, hotels: 1, names: ['Fort William Loch'] },
      { id: 'issue', siteNights: 22, hotels: 2, names: ['Snowdonia Gateway', 'Ullswater Lakeside'] },
      { id: 'consistent', siteNights: 284 },
    ],
  },
  'City Centre': {
    hotels: 188,
    sharePct: 6,
    trend: { dir: 'down', pct: 15 },
    groups: [
      { id: 'c1', siteNights: 180, hotels: 14, names: ['Leeds City Square', 'Bristol Broadmead', 'Newcastle Quayside'] },
      { id: 'c2', siteNights: 95, hotels: 8, names: ['Nottingham Castle', 'Sheffield Arena', 'Cardiff Central'] },
      { id: 'c3', siteNights: 60, hotels: 5, names: ['Birmingham NEC', 'Glasgow Central', 'Edinburgh Princes St'] },
      { id: 'issue', siteNights: 210, hotels: 17, names: ['Liverpool Albert Dock', 'Leicester Central', 'Cambridge Centre'] },
      { id: 'consistent', siteNights: 4719 },
    ],
  },
  Cultural: {
    hotels: 85,
    sharePct: 3,
    trend: { dir: 'down', pct: 10 },
    groups: [
      { id: 'c1', siteNights: 30, hotels: 2, names: ['Bath Abbey', 'Canterbury Cathedral'] },
      { id: 'c2', siteNights: 45, hotels: 3, names: ['York Minster', 'Oxford Castle', 'Stratford Bridge'] },
      { id: 'issue', siteNights: 35, hotels: 3, names: ['Chester Rows', 'Lincoln Cathedral', 'Salisbury Close'] },
      { id: 'consistent', siteNights: 2270 },
    ],
  },
  'Key Town': {
    hotels: 93,
    sharePct: 3,
    trend: { dir: 'down', pct: 20 },
    groups: [
      { id: 'c1', siteNights: 55, hotels: 4, names: ['Swindon Central', 'Stevenage Central', 'Basingstoke Central'] },
      { id: 'c3', siteNights: 20, hotels: 1, names: ['Cheltenham Racecourse'] },
      { id: 'issue', siteNights: 70, hotels: 5, names: ['Doncaster Lakeside', 'Telford Central', 'Ipswich Waterfront'] },
      { id: 'consistent', siteNights: 2459 },
    ],
  },
  'City Suburb': {
    hotels: 120,
    sharePct: null,
    trend: null,
    groups: [
      { id: 'issue', siteNights: 90, hotels: 5, names: ['Bristol Filton', 'Salford Quays', 'Leeds Wortley'] },
      { id: 'consistent', siteNights: 3270 },
    ],
  },
  'Inner London': {
    hotels: 34,
    sharePct: null,
    trend: null,
    groups: [
      { id: 'issue', siteNights: 15, hotels: 1, names: ['London Greenwich'] },
      { id: 'consistent', siteNights: 937 },
    ],
  },
  Town: {
    hotels: 216,
    sharePct: null,
    trend: null,
    groups: [{ id: 'consistent', siteNights: 6048 }],
  },
}

const contradictionIds: DummyGroupId[] = ['c1', 'c2', 'c3']

/** Confirms the fixed dummy figures add up. Throws in development when they do not. */
export function assertSegmentDummy() {
  let hotels = 0
  for (const [segment, row] of Object.entries(segmentDummy)) {
    hotels += row.hotels
    const nights = row.groups.reduce((sum, group) => sum + group.siteNights, 0)
    const expected = row.hotels * SITE_NIGHT_WINDOW
    if (nights !== expected) throw new Error(`${segment}: ${nights} site nights, expected ${expected} (${row.hotels} hotels × ${SITE_NIGHT_WINDOW})`)
    const contradictions = row.groups.filter((group) => contradictionIds.includes(group.id)).reduce((sum, group) => sum + group.siteNights, 0)
    if ((contradictions === 0) !== (row.sharePct === null)) throw new Error(`${segment}: contradiction nights and share do not agree`)
  }
  if (hotels !== 841) throw new Error(`Dummy segments total ${hotels} hotels, expected 841`)
}

if (import.meta.env.DEV) assertSegmentDummy()
