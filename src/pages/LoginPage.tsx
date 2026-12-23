import { ClockPanel } from './ClockPanel'
import { LoginForm } from './LoginForm'
import './LoginPage.css'

export function LoginPage() {
  return (
    <div className="login">
      <ClockPanel />
      <main className="login-sheet">
        <LoginForm />
      </main>
    </div>
  )
}
