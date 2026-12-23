import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Backdrop } from './components/Backdrop'
import { loadProfile } from './lib/auth'
import { emailedCode, googleFailed, usePath } from './lib/route'
import { supabase } from './lib/supabase'
import { areas } from './pages/areas'
import { AuthLayout } from './pages/AuthLayout'
import { ConfirmView } from './pages/ConfirmView'
import { HomeLayout } from './pages/HomeLayout'
import { AreaPlaceholder, HomePage } from './pages/HomePage'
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

  const userId = session?.user.id
  // Null until loaded, so nobody sees a greeting that changes a moment later.
  const [name, setName] = useState<string | null>(null)
  useEffect(() => {
    if (!userId) return
    let current = true
    void loadProfile().then((profile) => {
      if (current) setName(profile?.full_name ?? '')
    })
    return () => {
      current = false
      setName(null)
    }
  }, [userId])

  const resetting = path === '/reset-password'
  const home = Boolean(session) && !resetting
  const area = areas.find((a) => a.path === path)

  useEffect(() => {
    const title = home ? (area?.name ?? 'Home') : (titles[path] ?? 'Sign in')
    document.title = `${title} | TimePulz`
  }, [home, area, path])

  const shared = { email, onEmailChange: setEmail }

  function authView() {
    if (resetting) return <ResetView {...shared} onDone={() => setNews('password-changed')} />
    if (path === '/register') return <RegisterView {...shared} />
    if (path === '/confirm') return <ConfirmView {...shared} />
    return <SignInView {...shared} news={news} onLeave={() => setNews(null)} />
  }

  function page() {
    if (home) {
      if (name === null) return null
      return (
        <HomeLayout name={name || (session?.user.email ?? '')}>
          {area ? <AreaPlaceholder name={area.name} /> : <HomePage name={name} />}
        </HomeLayout>
      )
    }
    if (session === undefined && !resetting) return null
    return <AuthLayout>{authView()}</AuthLayout>
  }

  return (
    <>
      <Backdrop scene={home ? 'home' : 'auth'} />
      {page()}
    </>
  )
}
