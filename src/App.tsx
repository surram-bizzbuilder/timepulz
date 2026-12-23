import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { emailedCode, googleFailed, usePath } from './lib/route'
import { supabase } from './lib/supabase'
import { AccountView } from './pages/AccountView'
import { AuthLayout } from './pages/AuthLayout'
import { ConfirmView } from './pages/ConfirmView'
import { RegisterView } from './pages/RegisterView'
import { ResetView } from './pages/ResetView'
import { SignInView, type SignInNews } from './pages/SignInView'

const titles: Record<string, string> = {
  '/register': 'Create your account',
  '/confirm': 'Confirm your email',
  '/reset-password': 'Reset your password',
}

export function App() {
  const path = usePath()
  // `undefined` while the saved session is being read.
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const [email, setEmail] = useState(emailedCode?.email ?? '')
  const [news, setNews] = useState<SignInNews>(googleFailed ? 'google-failed' : null)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      if (next) setNews(null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    document.title = `${titles[path] ?? 'Sign in'} | TimePulz`
  }, [path])

  const shared = { email, onEmailChange: setEmail }

  function view() {
    if (path === '/reset-password') {
      return <ResetView {...shared} onDone={() => setNews('password-changed')} />
    }
    if (session === undefined) return null
    if (session) return <AccountView user={session.user} />
    if (path === '/register') return <RegisterView {...shared} />
    if (path === '/confirm') return <ConfirmView {...shared} />
    return <SignInView {...shared} news={news} onLeave={() => setNews(null)} />
  }

  return <AuthLayout>{view()}</AuthLayout>
}
