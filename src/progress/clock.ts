import { useEffect, useState } from 'react'
import { REFETCH_MS } from './config.ts'
import { londonDate, msUntilLondonMidnight } from './header.ts'

/** Today's date in Europe/London. Tests pass a date into the selectors; the screen reads it from here. */
export function useToday(): string {
  const [today, setToday] = useState(() => londonDate(new Date()))
  useEffect(() => {
    let alive = true
    let midnight = 0
    const sync = () => setToday(londonDate(new Date()))
    const arm = () => {
      midnight = window.setTimeout(() => {
        if (!alive) return
        sync()
        arm()
      }, msUntilLondonMidnight(new Date()))
    }
    window.addEventListener('focus', sync)
    const interval = window.setInterval(sync, REFETCH_MS)
    arm()
    return () => {
      alive = false
      window.removeEventListener('focus', sync)
      window.clearInterval(interval)
      window.clearTimeout(midnight)
    }
  }, [])
  return today
}
