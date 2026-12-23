import type { ReactNode } from 'react'
import { ClockPanel } from './ClockPanel'
import './AuthLayout.css'

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="rings" aria-hidden="true">
        <span className="ring" />
        <span className="ring" />
        <span className="ring" />
        <span className="wave" />
        <span className="wave" />
      </div>
      <ClockPanel />
      <main className="glass">{children}</main>
    </div>
  )
}
