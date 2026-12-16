/** Calendar-day thresholds for the live-by countdown. One place, so the pill and the tests share them. */
export const countdownThresholds = {
  /** This many days or more: neutral pill. */
  neutralFrom: 8,
  /** From this many days up to neutralFrom: soft amber. */
  softFrom: 3,
  /** From this many days up to softFrom: solid amber. Below dueFrom: overdue. */
  dueFrom: 0,
} as const

/** A load that has not settled by now becomes an error with Retry. */
export const LOAD_TIMEOUT_MS = 10_000

/** How often a visible change is read again, alongside window focus. */
export const REFETCH_MS = 60_000

export const TIMEZONE = 'Europe/London'
