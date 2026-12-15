/**
 * Reading what an auth email's link brought back in the URL hash (supabase mode, D-058). Supabase
 * Auth puts `#error=…&error_code=…` there when a link has expired or was already used; on success
 * the tokens are there instead, and supabase-js removes them at once.
 */
export type AuthLinkProblem = 'expired' | 'invalid'

/** "expired" for an expired or used link, "invalid" for any other link error, or null. */
export function authLinkProblem(hash: string): AuthLinkProblem | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  if (!params.has('error') && !params.has('error_code')) return null
  return params.get('error_code') === 'otp_expired' ? 'expired' : 'invalid'
}
