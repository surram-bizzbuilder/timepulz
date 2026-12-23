import { greeting } from '../lib/greeting'
import { go } from '../lib/route'
import { useNow } from '../lib/useNow'
import { areas } from './areas'

export function HomePage({ name }: { name: string }) {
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
      <button type="button" className="text-button" onClick={() => go('/')}>
        Back to home
      </button>
    </div>
  )
}
