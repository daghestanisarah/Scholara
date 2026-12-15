/**
 * What the auth service reports to the pages, the same in both data sources (D-031, D-058).
 * The pages show `message` as it is; `code` lets them add the right action (e.g. "Resend").
 */

/** Shown for every failed sign-in: never say whether the email or the password was wrong. */
export const SIGN_IN_ERROR = 'Email or password is incorrect.'

/** Shown only after the right password for an account whose email isn't confirmed yet. */
export const EMAIL_NOT_CONFIRMED_ERROR = 'Confirm your email first.'

/** Minimum password length (also enforced by Supabase Auth: `minimum_password_length`). */
export const MIN_PASSWORD_LENGTH = 8

export type AuthFailureCode =
  | 'invalid_credentials'
  | 'email_not_confirmed'
  | 'rate_limited'
  | 'weak_password'
  | 'same_password'
  | 'session_expired'
  | 'email_unavailable'
  | 'unavailable'

export const AUTH_FAILURE_MESSAGES: Record<AuthFailureCode, string> = {
  invalid_credentials: SIGN_IN_ERROR,
  email_not_confirmed: EMAIL_NOT_CONFIRMED_ERROR,
  rate_limited: 'Too many attempts. Wait a minute and try again.',
  weak_password: `Choose a stronger password: at least ${MIN_PASSWORD_LENGTH} characters, with a letter and a number.`,
  same_password: 'Choose a password you haven’t used for this account before.',
  session_expired: 'This link has expired. Request a new one.',
  email_unavailable: 'That email can’t be used. Try another one.',
  unavailable: 'Scholara couldn’t be reached. Check your connection and try again.',
}

/** A failed auth request, with a message that is safe to show. */
export class AuthFailure extends Error {
  readonly code: AuthFailureCode

  constructor(code: AuthFailureCode) {
    super(AUTH_FAILURE_MESSAGES[code])
    this.name = 'AuthFailure'
    this.code = code
  }
}

export function isAuthFailure(error: unknown, code?: AuthFailureCode): error is AuthFailure {
  return error instanceof AuthFailure && (code === undefined || error.code === code)
}
