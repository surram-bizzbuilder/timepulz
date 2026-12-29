import { useEffect, useState } from 'react'
import { loadUnread, type Unread } from './company'

const REFRESH = 30_000
const changes = new EventTarget()

/** Call after anything that may have changed what's unread, so the bell doesn't wait for its next check. */
export const refreshUnread = () => changes.dispatchEvent(new Event('change'))

/** What the bell shows. Null until the first answer. */
export function useUnread(enabled: boolean) {
  const [unread, setUnread] = useState<Unread | null>(null)

  useEffect(() => {
    if (!enabled) return
    let latest = 0
    const refresh = async () => {
      if (document.hidden) return
      const mine = ++latest
      try {
        const next = await loadUnread()
        // Only the latest answer counts, so a slow one can't bring back an old number.
        if (mine === latest) setUnread(next)
      } catch {
        // Keeps the last number. The next check tries again.
      }
    }
    void refresh()
    const timer = setInterval(refresh, REFRESH)
    changes.addEventListener('change', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      latest = -1
      clearInterval(timer)
      changes.removeEventListener('change', refresh)
      document.removeEventListener('visibilitychange', refresh)
      setUnread(null)
    }
  }, [enabled])

  return unread
}
