import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (key?.startsWith('sb_secret_')) {
  throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY holds a secret key. Replace it with the publishable key and revoke the secret one.')
}

const REMEMBER_KEY = 'timepulz.remember'

/** "Remember me" keeps the session after the browser closes; otherwise it ends with the tab. */
export function setRemember(remember: boolean) {
  if (remember) localStorage.setItem(REMEMBER_KEY, '1')
  else localStorage.removeItem(REMEMBER_KEY)
}

const sessionStore = {
  getItem: (name: string) => sessionStorage.getItem(name) ?? localStorage.getItem(name),
  setItem(name: string, value: string) {
    const [keep, clear] = localStorage.getItem(REMEMBER_KEY)
      ? [localStorage, sessionStorage]
      : [sessionStorage, localStorage]
    clear.removeItem(name)
    keep.setItem(name, value)
  },
  removeItem(name: string) {
    sessionStorage.removeItem(name)
    localStorage.removeItem(name)
  },
}

/** Null until the project's address and publishable key are set in `.env.local`. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, { auth: { flowType: 'pkce', storageKey: 'timepulz.session', storage: sessionStore } })
    : null

/**
 * A separate, memory-only client for password resets. A correct code signs its owner in,
 * so this keeps that short-lived session away from the rest of the site.
 */
export function createRecoveryClient() {
  if (!url || !key) return null
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'timepulz.recovery',
    },
  })
}
