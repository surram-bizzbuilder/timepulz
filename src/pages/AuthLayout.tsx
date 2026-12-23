import type { ReactNode } from 'react'
import { ClockPanel } from './ClockPanel'
import './AuthLayout.css'

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <ClockPanel />
      <main className="auth-main">{children}</main>
    </div>
  )
}
