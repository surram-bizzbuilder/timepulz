import type { Failure } from '../lib/auth'
import { dayName, hours, shiftsAt, type Shift } from '../lib/shifts'

type Props = { company: string; now: Date; shifts: Shift[] | null; failure: Failure | null; onRetry: () => void }

/** Today's shift in one sentence, on glass that fades into the page. */
export function ShiftPanel({ company, now, shifts, failure, onRetry }: Props) {
  if (!shifts) {
    return (
      <>
        <p>{failure ? 'We couldn’t load your shift.' : 'Loading your shift…'}</p>
        {failure && (
          <button type="button" className="text-button" onClick={onRetry}>
            Try again
          </button>
        )}
      </>
    )
  }

  const { remaining, finished, next } = shiftsAt(now, shifts)
  const [current, ...later] = remaining

  return (
    <>
      {current ? (
        <p>
          You have a shift at {company} today from <strong>{hours(current)}</strong>
        </p>
      ) : finished ? (
        <p>
          Your shift at {company} today is done. You worked <strong>{hours(finished)}</strong>
        </p>
      ) : (
        <p>
          <strong>You have no shift today</strong>
        </p>
      )}
      {later.map((shift) => (
        <p key={shift.starts_at} className="shift-more">
          Then again from {hours(shift)}.
        </p>
      ))}
      {!current && next && (
        <p className="shift-more">
          Your next shift is {dayName(next.starts_at)}, from {hours(next)}.
        </p>
      )}
    </>
  )
}
