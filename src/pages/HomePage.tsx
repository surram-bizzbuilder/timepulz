import { useCallback, useRef } from 'react'
import { BackHome } from '../components/BackHome'
import { loadShifts, type Access } from '../lib/company'
import { go } from '../lib/route'
import { useLoad } from '../lib/useLoad'
import { useNow } from '../lib/useNow'
import { useWelcome } from '../lib/useWelcome'
import type { Area } from './areas'
import { ShiftPanel } from './ShiftPanel'

type Props = { access: Access; areas: Area[]; signIn: string }

/** Tiles for what someone may open, beside their shift for today. */
export function HomePage({ access, areas, signIn }: Props) {
  const now = useNow()
  const today = now.toDateString()
  const member = access.member_id!
  // A new day changes `load`, which fetches the shifts again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => loadShifts(member), [member, today])
  const { data: shifts, failure, reload } = useLoad(load)
  const root = useRef<HTMLDivElement>(null)
  // Three tiles leave room for the shift along the bottom; admins' larger grid keeps it beside them.
  const settle = access.access === 'user' ? 'below' : 'side'
  const arrangement = useWelcome(root, signIn, shifts !== null || failure !== null, settle)

  return (
    <div className="landing" data-arrangement={arrangement} ref={root}>
      <h1 className="unseen">Home</h1>
      <svg width="0" height="0" className="ink" aria-hidden="true">
        <linearGradient id="area-ink" gradientUnits="userSpaceOnUse" x1="10" y1="4" x2="34" y2="46">
          <stop offset="0.35" stopColor="var(--apricot-400)" />
          <stop offset="1" stopColor="#e08f83" />
        </linearGradient>
      </svg>
      <ul className="tiles">
        {areas.map((area) => (
          <li key={area.path}>
            <button type="button" className="tile" onClick={() => go(area.path)}>
              <span className="tile-glass">
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  {area.icon}
                </svg>
              </span>
              {area.name}
            </button>
          </li>
        ))}
      </ul>
      {arrangement !== 'centred' && (
        <section className="shift" aria-label="Your shift">
          <span className="shift-glass" />
          <div className="shift-text">
            <ShiftPanel now={now} shifts={shifts} failure={failure} onRetry={() => void reload()} />
          </div>
        </section>
      )}
    </div>
  )
}

/** Shown for an area until its own page is built. */
export function AreaPlaceholder({ name }: { name: string }) {
  return (
    <div className="placeholder">
      <h1>{name}</h1>
      <p>This page isn’t built yet.</p>
      <BackHome />
    </div>
  )
}

/** Shown to someone with an account that no company has added yet. */
export function NoAccess({ email, onRetry }: { email: string; onRetry: () => void }) {
  return (
    <div className="placeholder">
      <h1>Waiting for access</h1>
      <p>
        Your account works, but no company has given it access. Ask your company’s admin to add <strong>{email}</strong>.
      </p>
      <button type="button" className="text-button" onClick={onRetry}>
        Check again
      </button>
    </div>
  )
}

/** Shown to a company's people while their super admin sets it up. */
export function BeingSetUp({ company, onRetry }: { company: string; onRetry: () => void }) {
  return (
    <div className="placeholder">
      <h1>{company} is being set up</h1>
      <p>Your super admin is choosing how the company works in TimePulz. Check back soon.</p>
      <button type="button" className="text-button" onClick={onRetry}>
        Check again
      </button>
    </div>
  )
}
