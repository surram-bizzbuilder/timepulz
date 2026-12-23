import { EyeIcon, EyeSlashIcon, InfoIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { useRef, useState, type FormEvent } from 'react'
import { TextField } from '../components/TextField'
import { signIn } from '../lib/auth'

type Errors = { email?: string; password?: string }
type Notice = { tone: 'error' | 'info'; text: string }

const noticeIcons = { error: WarningCircleIcon, info: InfoIcon }

function validate(email: string, password: string): Errors {
  const errors: Errors = {}
  if (!email) errors.email = 'Enter your work email.'
  else if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = 'Enter a full email address, like name@company.com.'
  if (!password) errors.password = 'Enter your password.'
  return errors
}

export function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return

    const address = email.trim()
    const found = validate(address, password)
    setErrors(found)
    setNotice(null)
    setSignedIn(false)
    if (found.email) return emailRef.current?.focus()
    if (found.password) return passwordRef.current?.focus()

    setBusy(true)
    const result = await signIn({ email: address, password, remember })
    setBusy(false)

    if (result === 'wrong-credentials') {
      setNotice({ tone: 'error', text: 'That email and password don’t match. Check both and try again.' })
      setPassword('')
      passwordRef.current?.focus()
    } else if (result === 'unavailable') {
      setNotice({ tone: 'error', text: 'We couldn’t reach TimePulz. Check your connection and try again.' })
    } else {
      // The first page after sign-in opens from here once it exists.
      setSignedIn(true)
    }
  }

  const NoticeIcon = notice && noticeIcons[notice.tone]

  return (
    <form className="login-form" onSubmit={handleSubmit} noValidate>
      <h1>Sign in</h1>

      <div className="login-notice" role="status" data-tone={notice?.tone}>
        {notice && NoticeIcon && (
          <p>
            <NoticeIcon weight="fill" aria-hidden="true" />
            {notice.text}
          </p>
        )}
      </div>

      <TextField
        ref={emailRef}
        label="Work email"
        type="email"
        name="email"
        autoComplete="username"
        value={email}
        error={errors.email}
        onChange={(e) => {
          setEmail(e.target.value)
          setErrors((prev) => ({ ...prev, email: undefined }))
        }}
      />

      <TextField
        ref={passwordRef}
        label="Password"
        type={showPassword ? 'text' : 'password'}
        name="password"
        autoComplete="current-password"
        value={password}
        error={errors.password}
        onChange={(e) => {
          setPassword(e.target.value)
          setErrors((prev) => ({ ...prev, password: undefined }))
        }}
        action={
          <button
            type="button"
            className="password-toggle"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword((shown) => !shown)}
          >
            {showPassword ? <EyeSlashIcon weight="fill" /> : <EyeIcon weight="fill" />}
          </button>
        }
      />

      <div className="login-options">
        <label className="remember">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Remember me
        </label>
        <button
          type="button"
          className="text-button"
          onClick={() =>
            setNotice({ tone: 'info', text: 'Password reset isn’t ready yet. Ask your administrator to help you get in.' })
          }
        >
          Forgot password?
        </button>
      </div>

      <button type="submit" className="pill-button" aria-disabled={busy} data-busy={busy || undefined}>
        {busy ? 'Signing in…' : signedIn ? 'Signed in' : 'Sign in'}
      </button>

      <p className="login-help">TimePulz is by invitation. Need access? Ask your company’s administrator.</p>
    </form>
  )
}
