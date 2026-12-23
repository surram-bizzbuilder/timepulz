import type { User } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { loadProfile, signOut } from '../lib/auth'

/** A stand-in for the first page after sign-in, until the timesheet page exists. */
export function AccountView({ user }: { user: User }) {
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof loadProfile>>>(null)

  useEffect(() => {
    void loadProfile().then(setProfile)
  }, [user.id])

  const methods = (user.app_metadata.providers as string[] | undefined) ?? []

  return (
    <div className="auth-form">
      <h1>You’re signed in</h1>
      <dl className="account">
        <div>
          <dt>Name</dt>
          <dd>{profile ? profile.full_name || 'Not set' : '…'}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt>Signs in with</dt>
          <dd>{methods.map((m) => (m === 'google' ? 'Google' : 'Email and password')).join(', ')}</dd>
        </div>
      </dl>
      <button type="button" className="pill-button" onClick={() => void signOut()}>
        Sign out
      </button>
    </div>
  )
}
