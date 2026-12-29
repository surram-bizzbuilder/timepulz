import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { Backdrop } from './components/Backdrop'
import { loadName, type Failure } from './lib/auth'
import { loadAccess, type Access } from './lib/company'
import { Bell } from './components/Bell'
import { LoadState } from './components/Panel'
import { emailedCode, go, googleFailed, usePath } from './lib/route'
import { supabase } from './lib/supabase'
import { useUnread } from './lib/useUnread'
import { ApprovalsPage } from './pages/ApprovalsPage'
import { areasFor } from './pages/areas'
import { AuthLayout } from './pages/AuthLayout'
import { ConfirmView } from './pages/ConfirmView'
import { CompaniesPage } from './pages/CompaniesPage'
import { HomeLayout } from './pages/HomeLayout'
import { AreaPlaceholder, BeingSetUp, HomePage, NoAccess } from './pages/HomePage'
import { HrPage } from './pages/HrPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { RegisterView } from './pages/RegisterView'
import { ResetView } from './pages/ResetView'
import { SetupPage } from './pages/SetupPage'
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
  // Null until loaded, so nobody sees a page meant for someone else, even briefly.
  const [person, setPerson] = useState<{ name: string; access: Access } | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)

  const loadPerson = useCallback(async () => {
    try {
      const [name, access] = await Promise.all([loadName(), loadAccess()])
      setPerson({ name, access })
      setFailure(null)
    } catch (error) {
      setFailure(error as Failure)
    }
  }, [])

  useEffect(() => {
    if (!userId) return
    void loadPerson()
    // Someone's position can change while they work, so check again when they come back to the tab.
    const recheck = () => {
      if (!document.hidden) void loadPerson()
    }
    document.addEventListener('visibilitychange', recheck)
    return () => {
      document.removeEventListener('visibilitychange', recheck)
      setPerson(null)
      setFailure(null)
    }
  }, [userId, loadPerson])

  const resetting = path === '/reset-password'
  const home = Boolean(session) && !resetting
  const access = person?.access
  const areas = areasFor(access?.access ?? null)
  // An area outside someone's access is treated like any unknown address: they land on home.
  const area = areas.find((a) => a.path === path)
  const settingUp = access?.access === 'super_admin' && !access.company?.configured
  // Only people using a company that is set up have anything to be told.
  const notified = Boolean(access?.access && access.company?.configured)
  const unread = useUnread(home && notified)
  const reading = notified && path === '/notifications'
  const working = home && (reading || access?.owner || settingUp || area?.path === '/hr' || area?.path === '/approvals')

  const undecided = !resetting && (session === undefined || (home && !person && !failure))

  useEffect(() => {
    const title = home ? access?.owner ? 'Companies' : settingUp ? 'Set up' : reading ? 'Notifications' : (area?.name ?? 'Home') : (titles[path] ?? 'Sign in')
    document.title = `${title} | TimePulz`
  }, [home, area, path, access?.owner, settingUp, reading])

  const shared = { email, onEmailChange: setEmail }

  function authView() {
    if (resetting) return <ResetView {...shared} onDone={() => setNews('password-changed')} />
    if (path === '/register') return <RegisterView {...shared} />
    if (path === '/confirm') return <ConfirmView {...shared} />
    return <SignInView {...shared} news={news} onLeave={() => setNews(null)} />
  }

  function homeView(access: Access) {
    if (access.owner) return <CompaniesPage />
    if (!access.access) return <NoAccess email={session?.user.email ?? ''} onRetry={() => void loadPerson()} />
    if (!access.company?.configured) {
      if (access.access !== 'super_admin') {
        return <BeingSetUp company={access.company?.name ?? ''} onRetry={() => void loadPerson()} />
      }
      return (
        <SetupPage
          company={access.company!}
          onDone={async () => {
            await loadPerson()
            go('/approvals')
          }}
        />
      )
    }
    if (reading) return <NotificationsPage unread={unread} />
    if (area?.path === '/hr') return <HrPage access={access} onCompanyChange={loadPerson} />
    if (area?.path === '/approvals') return <ApprovalsPage access={access} />
    if (area) return <AreaPlaceholder name={area.name} />
    return <HomePage access={access} areas={areas} signIn={session?.user.last_sign_in_at ?? ''} />
  }

  function page() {
    if (home) {
      if (!person && !failure) return null
      return (
        <HomeLayout
          name={person?.name || (session?.user.email ?? '')}
          bell={notified && <Bell unread={unread} signIn={session?.user.last_sign_in_at ?? ''} here={reading} />}
        >
          {person ? homeView(person.access) : <LoadState failure={failure} onRetry={() => void loadPerson()} />}
        </HomeLayout>
      )
    }
    if (session === undefined && !resetting) return null
    return <AuthLayout>{authView()}</AuthLayout>
  }

  return (
    <>
      {/* No circles until it's known which page this is, so the wrong ones never flash by. */}
      <Backdrop scene={undecided ? null : working ? 'work' : home ? 'home' : 'auth'} />
      {page()}
    </>
  )
}
