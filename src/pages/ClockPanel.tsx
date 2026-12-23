import { Logo } from '../components/Logo'
import { greeting } from '../lib/greeting'
import { useNow } from '../lib/useNow'

const pad = (n: number) => String(n).padStart(2, '0')

export function ClockPanel() {
  const now = useNow()
  const hours = pad(now.getHours())
  const minutes = pad(now.getMinutes())

  return (
    <header className="clock-panel">
      <Logo />
      <div className="clock">
        <p className="clock-greeting">{greeting(now.getHours())}!</p>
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
