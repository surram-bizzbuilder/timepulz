import { useRef, useState, type FormEvent } from 'react'
import { GoogleIcon } from '../components/GoogleIcon'
import { Notice, type NoticeContent } from '../components/Notice'
import { PasswordField } from '../components/PasswordField'
import { TextField } from '../components/TextField'
import { emailProblem, resendConfirmation, signIn, signInWithGoogle } from '../lib/auth'
import { go, type Path } from '../lib/route'
import type { EmailProps } from './types'

/** Something that happened just before this view opened. */
export type SignInNews = 'password-changed' | 'google-failed' | null

const newsNotices: Record<NonNullable<SignInNews>, NoticeContent> = {
  'password-changed': { tone: 'success', text: 'Password changed. Sign in with your new one.' },
  'google-failed': { tone: 'error', text: 'Google sign-in didn’t finish. Try again, or use your email.' },
}

type Props = EmailProps & { news: SignInNews; onLeave: () => void }

export function SignInView({ email, onEmailChange, news, onLeave }: Props) {
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [notice, setNotice] = useState<NoticeContent | null>(news && newsNotices[news])
  const [busy, setBusy] = useState<'email' | 'google' | null>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  function leave(path: Path) {
    onLeave()
    go(path)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const address = email.trim()
    const found = { email: emailProblem(address), password: password ? undefined : 'Enter your password.' }
    setErrors(found)
    setNotice(null)
    if (found.email) return emailRef.current?.focus()
    if (found.password) return passwordRef.current?.focus()

    setBusy('email')
    const failure = await signIn(address, password, remember)
    setBusy(null)
    // On success the session change swaps this view out for the landing page.
    if (!failure) return go('/')
    if (failure.code === 'email_not_confirmed') {
      onEmailChange(address)
      void resendConfirmation(address)
      return leave('/confirm')
    }
    setNotice({ tone: 'error', text: failure.message })
    if (failure.code === 'invalid_credentials') {
      setPassword('')
      passwordRef.current?.focus()
    }
  }

  async function handleGoogle() {
    if (busy) return
    setBusy('google')
    setNotice(null)
    const failure = await signInWithGoogle(remember)
    // On success the browser is already leaving for Google.
    if (failure) {
      setBusy(null)
      setNotice({ tone: 'error', text: failure.message })
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <h1>Sign in</h1>
      <Notice notice={notice} />

      <button type="button" className="google-button" onClick={handleGoogle} aria-disabled={busy !== null}>
        <GoogleIcon />
        {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
      </button>
      <p className="or">or</p>

      <TextField
        ref={emailRef}
        label="Work email"
        type="email"
        name="email"
        autoComplete="username"
        value={email}
        error={errors.email}
        onChange={(e) => {
          onEmailChange(e.target.value)
          setErrors((prev) => ({ ...prev, email: undefined }))
        }}
      />
      <PasswordField
        ref={passwordRef}
        label="Password"
        autoComplete="current-password"
        value={password}
        error={errors.password}
        onChange={(e) => {
          setPassword(e.target.value)
          setErrors((prev) => ({ ...prev, password: undefined }))
        }}
      />

      <div className="form-row">
        <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Remember me
        </label>
        <button type="button" className="text-button" onClick={() => leave('/reset-password')}>
          Forgot password?
        </button>
      </div>

      <button type="submit" className="pill-button" aria-disabled={busy !== null} data-busy={busy ? '' : undefined}>
        {busy === 'email' ? 'Signing in…' : 'Sign in'}
      </button>
      <p className="form-foot">
        New to TimePulz?{' '}
        <button type="button" className="text-button" onClick={() => leave('/register')}>
          Create an account
        </button>
      </p>
    </form>
  )
}
