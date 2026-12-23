import { isAuthRetryableFetchError, type AuthError, type SupabaseClient } from '@supabase/supabase-js'
import { createRecoveryClient, setRemember, supabase } from './supabase'

export type Failure = { code: string; message: string }
/** Null means it worked. */
export type Result = Failure | null

export const CODE_LENGTH = 6
export const MIN_PASSWORD = 12
/** bcrypt ignores everything after 72 bytes, so longer passwords are refused instead of cut. */
const MAX_PASSWORD_BYTES = 72

const messages: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match. Try again, or use Google if that’s how you joined.',
  email_not_confirmed: 'Confirm your email to finish creating your account.',
  otp_expired: 'That code is wrong or has expired. Check it, or send a new one.',
  weak_password: 'That password is too easy to guess. Choose a longer or less common one.',
  same_password: 'That’s already your password. Choose a different one.',
  email_address_invalid: 'We can’t send to that email address. Check it for typos.',
  over_request_rate_limit: 'Too many attempts. Wait a few minutes, then try again.',
  over_email_send_rate_limit: 'Too many emails sent. Wait a few minutes, then try again.',
}

function explain(error: AuthError | null): Result {
  if (!error) return null
  if (isAuthRetryableFetchError(error)) {
    return { code: 'offline', message: 'We couldn’t reach TimePulz. Check your connection and try again.' }
  }
  const code = error.code ?? (error.status === 429 ? 'over_request_rate_limit' : 'unknown')
  return { code, message: messages[code] ?? 'Something went wrong on our side. Try again in a moment.' }
}

const notConnected: Failure = {
  code: 'not_connected',
  message: 'TimePulz isn’t connected to its database yet.',
}

export function emailProblem(email: string) {
  if (!email) return 'Enter your work email.'
  if (!/^\S+@\S+\.\S+$/.test(email)) return 'Enter a full email address, like name@company.com.'
}

export function newPasswordProblem(password: string) {
  if (!password) return 'Choose a password.'
  if ([...password].length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return 'That’s too long. Use 72 characters or fewer.'
}

export function codeProblem(code: string) {
  if (code.length !== CODE_LENGTH) return `Enter the ${CODE_LENGTH}-digit code from the email.`
}

export async function signIn(email: string, password: string, remember: boolean): Promise<Result> {
  if (!supabase) return notConnected
  setRemember(remember)
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  return explain(error)
}

export async function signInWithGoogle(remember: boolean): Promise<Result> {
  if (!supabase) return notConnected
  setRemember(remember)
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/`, queryParams: { prompt: 'select_account' } },
  })
  return explain(error)
}

export async function register(fullName: string, email: string, password: string): Promise<Result> {
  if (!supabase) return notConnected
  const { error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } })
  // Never reveal that an address already has an account: carry on as for a new one.
  if (error?.code === 'user_already_exists' || error?.code === 'email_exists') return null
  return explain(error)
}

export async function confirmEmail(email: string, code: string): Promise<Result> {
  if (!supabase) return notConnected
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
  return explain(error)
}

export async function resendConfirmation(email: string): Promise<Result> {
  if (!supabase) return notConnected
  const { error } = await supabase.auth.resend({ type: 'signup', email })
  return explain(error)
}

export async function requestReset(email: string): Promise<Result> {
  if (!supabase) return notConnected
  // The recovery client doesn't use PKCE, so the emailed code works on any device.
  const { error } = await createRecoveryClient()!.auth.resetPasswordForEmail(email)
  // The per-address wait applies only to real accounts, so showing it would reveal who has one.
  if (error?.code === 'over_email_send_rate_limit') return null
  return explain(error)
}

/** Holds one password reset: the code is spent once, then the new password can be retried. */
export function createReset() {
  let client: SupabaseClient | null = null

  return async function finish(email: string, code: string, password: string): Promise<Result> {
    if (!client) {
      const candidate = createRecoveryClient()
      if (!candidate) return notConnected
      const { error } = await candidate.auth.verifyOtp({ email, token: code, type: 'recovery' })
      if (error) return explain(error)
      client = candidate
    }
    const { error } = await client.auth.updateUser({ password })
    if (error) return explain(error)
    // Whoever may have known the old password is signed out on every device.
    await client.auth.signOut({ scope: 'global' })
    await supabase?.auth.signOut({ scope: 'local' })
    return null
  }
}

export async function signOut() {
  await supabase?.auth.signOut({ scope: 'local' })
}

export async function loadProfile(): Promise<{ full_name: string; created_at: string } | null> {
  if (!supabase) return null
  const { data } = await supabase.from('profiles').select('full_name, created_at').maybeSingle()
  return data
}
