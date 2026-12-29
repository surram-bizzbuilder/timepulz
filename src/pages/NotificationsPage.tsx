import { ArrowRightIcon, CheckIcon, ClockIcon, HourglassMediumIcon, ProhibitIcon, XIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Notice, type NoticeContent } from '../components/Notice'
import { LoadState, Panel } from '../components/Panel'
import { kindNames, loadNotifications, markRead, type Notification, type NotificationKind, type Unread } from '../lib/company'
import { go } from '../lib/route'
import { startOfToday } from '../lib/shifts'
import { dateRange, dayCount } from '../lib/timeOff'
import { useLoad } from '../lib/useLoad'
import { refreshUnread } from '../lib/useUnread'
import './NotificationsPage.css'

/** How each kind looks and reads, and where it leads. A new kind of notification only needs an entry here. */
const kinds: Record<
  NotificationKind,
  { icon: ReactNode; tone?: 'good' | 'bad'; title: (n: Notification) => string; open?: () => void }
> = {
  approval_needed: {
    icon: <HourglassMediumIcon weight="fill" />,
    title: (n) => `${n.person} asked for ${subject(n)}`,
    open: () => go('/approvals', 'waiting'),
  },
  request_approved: {
    icon: <CheckIcon weight="bold" />,
    tone: 'good',
    title: (n) => `Your ${subject(n)} is approved`,
    open: () => go('/approvals', 'status'),
  },
  request_rejected: {
    icon: <XIcon weight="bold" />,
    tone: 'bad',
    title: (n) => `Your ${subject(n)} is not approved`,
    open: () => go('/approvals', 'status'),
  },
  request_cancelled: {
    icon: <ProhibitIcon weight="bold" />,
    title: (n) => `${n.person} cancelled their request for ${subject(n)}`,
  },
  timesheet_due: {
    icon: <ClockIcon weight="fill" />,
    title: () => 'Your timesheet needs your attention',
    open: () => go('/timesheets'),
  },
}

const subjects = { time_off: 'time off', timesheet: 'timesheet', schedule_change: 'schedule change' }
const subject = (n: Notification) => (n.request_kind ? subjects[n.request_kind] : 'request')

function details(n: Notification) {
  const about = n.time_off
    ? `${dateRange(n.time_off)} (${dayCount(n.time_off)})`
    : n.request_kind && `${kindNames[n.request_kind]}: ${n.summary}`
  const by = n.decided_by && `${n.kind === 'request_approved' ? 'Approved' : 'Decided'} by ${n.decided_by}`
  return [about, by].filter(Boolean).join('. ')
}

/** "Today" and "Yesterday", then everything older together. */
function byDay(list: Notification[]) {
  const today = startOfToday()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const groups: Record<string, Notification[]> = { Today: [], Yesterday: [], Earlier: [] }
  for (const n of list) {
    const at = new Date(n.created_at)
    groups[at >= today ? 'Today' : at >= yesterday ? 'Yesterday' : 'Earlier'].push(n)
  }
  return Object.entries(groups).filter(([, items]) => items.length)
}

const when = (value: string, day: boolean) =>
  new Date(value).toLocaleString('en-US', {
    ...(day && { month: 'short', day: 'numeric' }),
    hour: 'numeric',
    minute: '2-digit',
  })

export function NotificationsPage({ unread }: { unread: Unread | null }) {
  const { data: list, failure, reload } = useLoad(loadNotifications)
  const [notice, setNotice] = useState<NoticeContent | null>(null)

  // The bell already watches for changes, so the list follows it.
  const state = unread && `${unread.count} ${unread.newest}`
  const seen = useRef(state)
  useEffect(() => {
    if (state === seen.current) return
    seen.current = state
    void reload()
  }, [state, reload])

  async function read(id?: string) {
    const failed = await markRead(id)
    refreshUnread()
    await reload()
    setNotice(failed && { tone: 'error', text: failed.message })
  }

  function view() {
    if (!list) return <LoadState failure={failure} onRetry={() => void reload()} />
    if (list.length === 0) {
      return (
        <p className="panel-empty">
          Nothing here yet. You’ll be told when a request needs your decision, or when one of yours is decided.
        </p>
      )
    }
    const fresh = list.filter((n) => !n.read).length
    return (
      <>
        <div className="panel-head">
          <p>{fresh ? `${fresh} unread.` : 'You’re all caught up.'} Notifications are kept for 90 days.</p>
          {fresh > 0 && (
            <button type="button" className="text-button" onClick={() => void read()}>
              Mark all as read
            </button>
          )}
        </div>
        <Notice notice={notice} />
        {byDay(list).map(([day, items]) => (
          <section className="notifications" key={day}>
            <h2>{day}</h2>
            <ul>
              {items.map((n) => (
                <li key={n.id}>
                  <Item n={n} time={when(n.created_at, day === 'Earlier')} onRead={() => read(n.id)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </>
    )
  }

  return <Panel title="Notifications">{view()}</Panel>
}

function Item({ n, time, onRead }: { n: Notification; time: string; onRead: () => Promise<void> }) {
  const kind = kinds[n.kind]
  // Once someone has decided, there's nothing left to open on the approver's side.
  const open = n.kind === 'approval_needed' && !n.open ? undefined : kind.open
  const about = details(n)
  const content = (
    <>
      <span className="notification-icon" data-tone={kind.tone} aria-hidden="true">
        {kind.icon}
      </span>
      <span className="notification-text">
        <strong>
          {!n.read && <span className="unseen">Unread: </span>}
          {kind.title(n)}
        </strong>
        {about && <span>{about}</span>}
        {n.note && <q>{n.note}</q>}
        {n.kind === 'approval_needed' && (
          <span className="notification-state" data-open={n.open || undefined}>
            {n.open ? 'Needs your decision' : 'Nothing left for you to do'}
          </span>
        )}
      </span>
      <time dateTime={n.created_at}>{time}</time>
      <span className="notification-end" aria-hidden="true">
        {!n.read ? <span className="notification-dot" /> : open && <ArrowRightIcon weight="bold" />}
      </span>
    </>
  )
  if (n.read && !open) return <div className="notification">{content}</div>
  return (
    <button
      type="button"
      className="notification"
      data-unread={!n.read || undefined}
      onClick={() => {
        if (!n.read) void onRead()
        open?.()
      }}
    >
      {content}
    </button>
  )
}
