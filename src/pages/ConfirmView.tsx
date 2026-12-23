import { useState, type FormEvent } from 'react'
import { CodeField } from '../components/CodeField'
import { Notice, type NoticeContent } from '../components/Notice'
import { ResendButton } from '../components/ResendButton'
import { TextField } from '../components/TextField'
import { codeProblem, confirmEmail, emailProblem, resendConfirmation } from '../lib/auth'
import { emailedCode, go } from '../lib/route'
import type { EmailProps } from './types'

export function ConfirmView({ email, onEmailChange }: EmailProps) {
  // Someone who opened this page directly still has to say which email it is for.
  const [askEmail] = useState(!email)
  const [code, setCode] = useState(emailedCode?.code ?? '')
  const [errors, setErrors] = useState<{ email?: string; code?: string }>({})
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const found = { email: emailProblem(email.trim()), code: codeProblem(code) }
    setErrors(found)
    setNotice(null)
    if (found.email || found.code) return

    setBusy(true)
    const failure = await confirmEmail(email.trim(), code)
    setBusy(false)
    if (failure) return setNotice({ tone: 'error', text: failure.message })
    go('/')
  }

  async function handleResend() {
    const problem = emailProblem(email.trim())
    if (problem) return setErrors({ email: problem })
    const failure = await resendConfirmation(email.trim())
    setNotice(
      failure ? { tone: 'error', text: failure.message } : { tone: 'info', text: 'New code sent. Use the latest one.' },
    )
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <h1>Confirm your email</h1>
      {!askEmail && (
        <p className="form-intro">
          If <strong>{email}</strong> is new to TimePulz, we’ve sent it a code. It works for 10 minutes. Already
          registered? Sign in instead.
        </p>
      )}
      <Notice notice={notice} />
      {askEmail && (
        <TextField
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
      )}
      <CodeField
        value={code}
        error={errors.code}
        onCode={(value) => {
          setCode(value)
          setErrors((prev) => ({ ...prev, code: undefined }))
        }}
      />
      <button type="submit" className="pill-button" aria-disabled={busy} data-busy={busy ? '' : undefined}>
        {busy ? 'Checking…' : 'Confirm email'}
      </button>
      <div className="form-row">
        <button type="button" className="text-button" onClick={() => go('/')}>
          Back to sign in
        </button>
        <ResendButton onResend={handleResend} />
      </div>
    </form>
  )
}
