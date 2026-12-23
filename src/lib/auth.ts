export type Credentials = { email: string; password: string; remember: boolean }
export type SignInResult = 'ok' | 'wrong-credentials' | 'unavailable'

/**
 * Placeholder until a backend is chosen. Nothing is sent, stored or checked.
 * To preview the states, use an email starting with `wrong@` or `offline@`;
 * any other address succeeds.
 */
export async function signIn({ email }: Credentials): Promise<SignInResult> {
  await new Promise((resolve) => setTimeout(resolve, 1200))
  if (email.startsWith('wrong@')) return 'wrong-credentials'
  if (email.startsWith('offline@')) return 'unavailable'
  return 'ok'
}
