import { useEffect, useState } from 'react'

/**
 * Current time, refreshed every `intervalMs` (default 1 minute), so
 * greetings, dates and countdowns stay correct while a page is open.
 */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])

  return now
}
