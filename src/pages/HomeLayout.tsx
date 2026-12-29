import type { ReactNode } from 'react'
import { Logo } from '../components/Logo'
import { PersonMenu } from '../components/PersonMenu'
import { signOut } from '../lib/auth'
import { go } from '../lib/route'
import './Home.css'

/** The frame around every page once someone is signed in. */
export function HomeLayout({ name, bell, children }: { name: string; bell: ReactNode; children: ReactNode }) {
  return (
    <div className="home">
      <header className="home-bar">
        <button type="button" className="home-logo" aria-label="TimePulz home" onClick={() => go('/')}>
          <Logo />
        </button>
        <div className="home-tools">
          {bell}
          <PersonMenu name={name} onSignOut={() => void signOut().then(() => go('/'))} />
        </div>
      </header>
      <main className="home-main">{children}</main>
    </div>
  )
}
