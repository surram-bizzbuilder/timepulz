import { BackHome } from '../components/BackHome'
import { greeting } from '../lib/greeting'
import { go } from '../lib/route'
import { useNow } from '../lib/useNow'
import type { Area } from './areas'

export function HomePage({ name, areas }: { name: string; areas: Area[] }) {
  const now = useNow()
  const firstName = name.split(/\s+/)[0]

  return (
    <>
      <h1>
        {greeting(now.getHours())}
        {firstName && `, ${firstName}`}
      </h1>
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
    </>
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
