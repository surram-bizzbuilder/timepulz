import { Logo } from '../components/Logo'
import { useNow } from '../lib/useNow'

function greeting(hour: number) {
  if (hour >= 5 && hour < 12) return 'Good morning!'
  if (hour >= 12 && hour < 17) return 'Good afternoon!'
  return 'Good evening!'
}

const pad = (n: number) => String(n).padStart(2, '0')

export function ClockPanel() {
  const now = useNow()
  const hours = pad(now.getHours())
  const minutes = pad(now.getMinutes())

  return (
    <header className="clock-panel">
      <div className="rings" aria-hidden="true">
        <span className="ring" />
        <span className="ring" />
        <span className="ring" />
        <span className="wave" />
        <span className="wave" />
      </div>
      <Logo />
      <div className="clock">
        <p className="clock-greeting">{greeting(now.getHours())}</p>
        <time className="clock-time" dateTime={`${hours}:${minutes}`}>
          {hours}
          <span className="clock-colon">:</span>
          {minutes}
        </time>
        <p className="clock-date">
          {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
      </div>
    </header>
  )
}
