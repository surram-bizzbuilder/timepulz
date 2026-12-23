import { useRef, useState, type FormEvent } from 'react'
import { CodeField } from '../components/CodeField'
import { Notice, type NoticeContent } from '../components/Notice'
import { PasswordField } from '../components/PasswordField'
import { ResendButton } from '../components/ResendButton'
import { TextField } from '../components/TextField'
import { codeProblem, createReset, emailProblem, MIN_PASSWORD, newPasswordProblem, requestReset } from '../lib/auth'
import { emailedCode, go } from '../lib/route'
import type { EmailProps } from './types'

type Errors = { email?: string; code?: string; password?: string }

export function ResetView({ email, onEmailChange, onDone }: EmailProps & { onDone: () => void }) {
  const [step, setStep] = useState<'request' | 'change'>(emailedCode ? 'change' : 'request')
  const [code, setCode] = useState(emailedCode?.code ?? '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)
  const reset = useRef(createReset())
  const clear = (field: keyof Errors) => setErrors((prev) => ({ ...prev, [field]: undefined }))

  async function handleRequest(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const problem = emailProblem(email.trim())
    setErrors({ email: problem })
    setNotice(null)
    if (problem) return

    setBusy(true)
    const failure = await requestReset(email.trim())
    setBusy(false)
    if (failure) return setNotice({ tone: 'error', text: failure.message })
    setStep('change')
  }

  async function handleChange(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const found = { code: codeProblem(code), password: newPasswordProblem(password) }
    setErrors(found)
    setNotice(null)
    if (found.code || found.password) return

    setBusy(true)
    const failure = await reset.current(email.trim(), code, password)
    setBusy(false)
    if (failure) return setNotice({ tone: 'error', text: failure.message })
    onDone()
    go('/')
  }

  async function handleResend() {
    const failure = await requestReset(email.trim())
    reset.current = createReset()
    setCode('')
    setNotice(
      failure ? { tone: 'error', text: failure.message } : { tone: 'info', text: 'New code requested. Use the latest one.' },
    )
  }

  const back = (
    <button type="button" className="text-button" onClick={() => go('/')}>
      Back to sign in
    </button>
  )

  if (step === 'request') {
    return (
      <form className="auth-form" onSubmit={handleRequest} noValidate>
        <h1>Reset your password</h1>
        <p className="form-intro">Enter your email and we’ll send you a 6-digit code.</p>
        <Notice notice={notice} />
        <TextField
          label="Work email"
          type="email"
          name="email"
          autoComplete="username"
          value={email}
          error={errors.email}
          onChange={(e) => {
            onEmailChange(e.target.value)
            clear('email')
          }}
        />
        <button type="submit" className="pill-button" aria-disabled={busy} data-busy={busy ? '' : undefined}>
          {busy ? 'Sending…' : 'Send code'}
        </button>
        <div className="form-row">{back}</div>
      </form>
    )
  }

  return (
    <form className="auth-form" onSubmit={handleChange} noValidate>
      <h1>Choose a new password</h1>
      <p className="form-intro">
        If <strong>{email}</strong> has an account, a code is on its way. It works for 10 minutes.
      </p>
      <Notice notice={notice} />
      {/* Lets password managers save the new password against the right account. */}
      <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
      <CodeField
        value={code}
        error={errors.code}
        onCode={(value) => {
          setCode(value)
          clear('code')
        }}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        hint={`At least ${MIN_PASSWORD} characters. You’ll be signed out everywhere else.`}
        value={password}
        error={errors.password}
        onChange={(e) => {
          setPassword(e.target.value)
          clear('password')
        }}
      />
      <button type="submit" className="pill-button" aria-disabled={busy} data-busy={busy ? '' : undefined}>
        {busy ? 'Changing password…' : 'Change password'}
      </button>
      <div className="form-row">
        {back}
        <ResendButton onResend={handleResend} />
      </div>
    </form>
  )
}
