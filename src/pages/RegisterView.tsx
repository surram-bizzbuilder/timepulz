import { useRef, useState, type FormEvent } from 'react'
import { Notice, type NoticeContent } from '../components/Notice'
import { PasswordField } from '../components/PasswordField'
import { TextField } from '../components/TextField'
import { emailProblem, MIN_PASSWORD, newPasswordProblem, register } from '../lib/auth'
import { go } from '../lib/route'
import type { EmailProps } from './types'

type Errors = { name?: string; email?: string; password?: string }

export function RegisterView({ email, onEmailChange }: EmailProps) {
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const clear = (field: keyof Errors) => setErrors((prev) => ({ ...prev, [field]: undefined }))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const address = email.trim()
    const found: Errors = {
      name: name.trim() ? undefined : 'Enter your name.',
      email: emailProblem(address),
      password: newPasswordProblem(password),
    }
    setErrors(found)
    setNotice(null)
    if (found.name) return nameRef.current?.focus()
    if (found.email) return emailRef.current?.focus()
    if (found.password) return passwordRef.current?.focus()

    setBusy(true)
    const failure = await register(name.trim(), address, password)
    setBusy(false)
    if (failure) return setNotice({ tone: 'error', text: failure.message })
    onEmailChange(address)
    go('/confirm')
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <h1>Create your account</h1>
      <Notice notice={notice} />
      <TextField
        ref={nameRef}
        label="Full name"
        name="name"
        autoComplete="name"
        maxLength={100}
        value={name}
        error={errors.name}
        onChange={(e) => {
          setName(e.target.value)
          clear('name')
        }}
      />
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
          clear('email')
        }}
      />
      <PasswordField
        ref={passwordRef}
        label="Password"
        autoComplete="new-password"
        hint={`At least ${MIN_PASSWORD} characters. A few unrelated words work well.`}
        value={password}
        error={errors.password}
        onChange={(e) => {
          setPassword(e.target.value)
          clear('password')
        }}
      />
      <button type="submit" className="pill-button" aria-disabled={busy} data-busy={busy ? '' : undefined}>
        {busy ? 'Creating account…' : 'Create account'}
      </button>
      <p className="form-foot">
        Already have an account?{' '}
        <button type="button" className="text-button" onClick={() => go('/')}>
          Sign in
        </button>
      </p>
    </form>
  )
}
