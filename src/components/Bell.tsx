import { BellIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import type { Unread } from '../lib/company'
import { go } from '../lib/route'
import './Bell.css'

const KEY = 'timepulz.rung'
/** Right after signing in, the landing page's own animation plays first. */
const SETTLE = 4000

/**
 * Opens the notifications page and counts the unread ones. It rings once for each arrival, and
 * once after signing in if some are waiting. Otherwise it stays still.
 */
export function Bell({ unread, signIn, here }: { unread: Unread | null; signIn: string; here: boolean }) {
  const icon = useRef<HTMLSpanElement>(null)
  const [arrived, setArrived] = useState('')
  const count = unread?.count ?? 0
  const newest = unread?.newest ?? null

  useEffect(() => {
    if (!newest) return
    const [rungFor, rungAt = ''] = (sessionStorage.getItem(KEY) ?? '').split('|')
    const sameVisit = rungFor === signIn
    // Reading the newest one leaves an older one as newest, which isn't news.
    if (sameVisit && Date.parse(newest) <= Date.parse(rungAt)) return
    const timer = setTimeout(
      () => {
        sessionStorage.setItem(KEY, `${signIn}|${newest}`)
        if (sameVisit) setArrived(newest)
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
        icon.current?.animate(
          [0, 16, -14, 11, -8, 5, -2, 0].map((angle) => ({ transform: `rotate(${angle}deg)` })),
          { duration: 1100, easing: 'ease-in-out' },
        )
      },
      sameVisit ? 0 : SETTLE,
    )
    return () => clearTimeout(timer)
  }, [newest, signIn])

  return (
    <>
      <button
        type="button"
        className="bell"
        aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}
        aria-current={here ? 'page' : undefined}
        onClick={() => go('/notifications')}
      >
        <span className="bell-icon" ref={icon}>
          <BellIcon weight="fill" aria-hidden="true" />
        </span>
        {count > 0 && (
          <span className="bell-count" aria-hidden="true">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      <span className="unseen" role="status">
        {arrived && <span key={arrived}>You have a new notification.</span>}
      </span>
    </>
  )
}
