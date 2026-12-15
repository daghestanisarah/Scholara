/** Supabase Auth errors → the app's `AuthFailure` codes (supabase mode only). */
import { AuthFailure, type AuthFailureCode } from '@/services/authErrors'

interface SupabaseAuthError {
  code?: string
  status?: number
  name?: string
}

const CODES: Record<string, AuthFailureCode> = {
  invalid_credentials: 'invalid_credentials',
  email_not_confirmed: 'email_not_confirmed',
  over_request_rate_limit: 'rate_limited',
  over_email_send_rate_limit: 'rate_limited',
  weak_password: 'weak_password',
  same_password: 'same_password',
  session_not_found: 'session_expired',
  session_expired: 'session_expired',
  refresh_token_not_found: 'session_expired',
  email_exists: 'email_unavailable',
  email_address_invalid: 'email_unavailable',
  email_address_not_authorized: 'email_unavailable',
}

/**
 * The failure to show for a Supabase Auth error. Unknown errors become `fallback`, so a page never
 * shows a raw server message (which could say more than it should, e.g. whether an account exists).
 */
export function toAuthFailure(error: SupabaseAuthError, fallback: AuthFailureCode): AuthFailure {
  const code = error.code ? CODES[error.code] : undefined
  if (code) return new AuthFailure(code)
  if (error.status === 429) return new AuthFailure('rate_limited')
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return new AuthFailure('unavailable')
  return new AuthFailure(fallback)
}
