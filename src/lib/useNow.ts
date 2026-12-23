import { useEffect, useState } from 'react'

/** The current time, updated as each minute begins. */
export function useNow() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), 60_000 - (Date.now() % 60_000) + 20)
    // Timers stall while a tab sleeps, so catch up when it is shown again.
    const catchUp = () => {
      if (!document.hidden) setNow(new Date())
    }
    document.addEventListener('visibilitychange', catchUp)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', catchUp)
    }
  }, [now])

  return now
}
