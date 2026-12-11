/**
 * Single source of truth for the header data-status chip.
 * To demo a problem, change `activeScenario` to 'delayed' (or use the switch in the chip's popover).
 */
export type SourceHealth = 'healthy' | 'delayed' | 'failed'
export interface DataSource { name: string; status: SourceHealth; updated: string; mins: number }
export interface DataStatusObject { sources: DataSource[] }

export const scenarios: Record<'healthy' | 'delayed', DataStatusObject> = {
  healthy: {
    sources: [
      { name: 'Bookings (PMS)', status: 'healthy', updated: '12 min ago', mins: 12 },
      { name: 'Competitor rates', status: 'healthy', updated: '12 min ago', mins: 12 },
      { name: 'Search demand', status: 'healthy', updated: '14 min ago', mins: 14 },
      { name: 'Events calendar', status: 'healthy', updated: '1 h ago', mins: 60 },
      { name: 'Demand forecast', status: 'healthy', updated: '12 min ago', mins: 12 },
    ],
  },
  delayed: {
    sources: [
      { name: 'Bookings (PMS)', status: 'healthy', updated: '12 min ago', mins: 12 },
      { name: 'Competitor rates', status: 'delayed', updated: '3 h ago', mins: 180 },
      { name: 'Search demand', status: 'delayed', updated: '3 h ago', mins: 180 },
      { name: 'Events calendar', status: 'healthy', updated: '1 h ago', mins: 60 },
      { name: 'Demand forecast', status: 'healthy', updated: '12 min ago', mins: 12 },
    ],
  },
}

export const activeScenario: keyof typeof scenarios = 'healthy'

/** What the chip says, derived from the status object. */
export function summarise(s: DataStatusObject) {
  const bad = s.sources.filter((x) => x.status !== 'healthy')
  if (!bad.length) return { ok: true, text: `Updated ${[...s.sources].sort((a, b) => a.mins - b.mins)[0].updated}` }
  const failed = bad.filter((x) => x.status === 'failed').length
  const what = failed === bad.length ? 'failed' : failed ? 'delayed or failed' : 'delayed'
  const oldest = [...bad].sort((a, b) => b.mins - a.mins)[0]
  return { ok: false, text: `${bad.length} ${bad.length === 1 ? 'source' : 'sources'} ${what} · Updated ${oldest.updated}` }
}
