import type { ReactNode } from 'react'
import { Logo } from '../components/Logo'
import { signOut } from '../lib/auth'
import { go } from '../lib/route'
import './Home.css'

function initials(name: string) {
  const words = name.split(/\s+/).filter(Boolean)
  const letters = [words[0], words.length > 1 ? words[words.length - 1] : undefined]
  return letters.map((word) => (word ? [...word][0] : '')).join('').toUpperCase()
}

/** The frame around every page once someone is signed in. */
export function HomeLayout({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="home">
      <header className="home-bar">
        <button type="button" className="home-logo" aria-label="TimePulz home" onClick={() => go('/')}>
          <Logo />
        </button>
        <div className="person">
          <span className="person-mark" aria-hidden="true">
            {initials(name)}
          </span>
          <span className="person-name">{name}</span>
          <button type="button" className="text-button" onClick={() => void signOut().then(() => go('/'))}>
            Sign out
          </button>
        </div>
      </header>
      <main className="home-main">{children}</main>
    </div>
  )
}
