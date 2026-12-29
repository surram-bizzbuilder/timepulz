import { useSyncExternalStore } from 'react'

export type AreaPath = '/scheduling' | '/timesheets' | '/punch-clock' | '/hr' | '/communication' | '/approvals'
export type Path = '/' | '/notifications' | '/register' | '/confirm' | '/reset-password' | AreaPath

function subscribe(listener: () => void) {
  window.addEventListener('popstate', listener)
  return () => window.removeEventListener('popstate', listener)
}

export function usePath() {
  return useSyncExternalStore(subscribe, () => window.location.pathname)
}

/** `tab` opens a page at one of its tabs, and is kept for Back and reload. */
export function go(path: Path, tab?: string) {
  if (window.location.pathname !== path) window.history.pushState(tab ? { tab } : null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export const openTab = () => (window.history.state as { tab?: string } | null)?.tab

/**
 * Reads the email and code an emailed button carries. They travel after the `#`, which
 * browsers never send to a server, and are removed from the address bar straight away.
 */
export const emailedCode = (() => {
  const values: Record<string, string> = {}
  for (const part of window.location.hash.slice(1).split('&')) {
    const [name, value = ''] = part.split('=')
    try {
      values[name] = decodeURIComponent(value)
    } catch {
      // Ignore a damaged link; the person can still type the code.
    }
  }
  if (!values.email || !values.code) return null
  window.history.replaceState(null, '', window.location.pathname)
  return { email: values.email, code: values.code.replace(/\D/g, '').slice(0, 6) }
})()

/** True when Google sent the person back without signing them in. */
export const googleFailed = (() => {
  const failed = new URLSearchParams(window.location.search).has('error')
  if (failed) window.history.replaceState(null, '', window.location.pathname)
  return failed
})()
