/**
 * Supabase Auth (D-058): email + password, a confirmation email before the first sign-in, password
 * reset links. supabase-js keeps the session in localStorage (`scholara-auth`) and refreshes it.
 */
import { getAuthState, setAuthState } from '@/hooks/useAuth'
import { deviceTimeZone } from '@/lib/timeZone'
import { localeWeekStart } from '@/lib/weekStart'
import { ROUTES } from '@/routes/paths'
import type { AuthService } from '@/services/authService'
import { toAuthFailure } from './authErrors'
import { appLink, supabase } from './client'
import { supabaseStudentService } from './studentService'

/** Where the links in the emails lead (they must be allowed in the project's redirect URLs). */
const CONFIRMED_LINK = ROUTES.LOGIN
const RESET_LINK = ROUTES.RESET_PASSWORD

let started = false
let signingOut = false

/** True when this page was opened from a password-reset email (the tokens are still in the hash). */
function openedFromResetLink(): boolean {
  return /(?:^#|&)type=recovery(?:&|$)/.test(window.location.hash)
}

export const supabaseAuthService: AuthService = {
  startAuth() {
    if (started) return
    started = true
    let recoveryLink = openedFromResetLink()
    // Fires once the stored session (or the one in an email link) is known, then on every change,
    // also from other tabs. Only publishes: calling Supabase from inside this callback can deadlock.
    supabase().auth.onAuthStateChange((event, session) => {
      const userId = session?.user.id ?? null
      const recovery = event === 'PASSWORD_RECOVERY' || (recoveryLink && userId !== null)
      if (userId !== null) recoveryLink = false
      setAuthState(
        userId
          ? { status: 'signed_in', userId, passwordRecovery: recovery || undefined }
          : { status: 'signed_out', userId: null, signedOutByUser: signingOut },
      )
    })
  },

  async getDemoSignInEmail() {
    return null
  },

  async signIn(email, password) {
    const { data, error } = await supabase().auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw toAuthFailure(error, 'invalid_credentials')
    setAuthState({ status: 'signed_in', userId: data.user.id })
  },

  async signUp({ firstName, lastName, email, password }) {
    const { data, error } = await supabase().auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: appLink(CONFIRMED_LINK),
        // Read by the database's signup trigger to fill in the new profile, with the browser's time zone
        // (D-068) and first day of the week (D-069)
        data: { first_name: firstName.trim(), last_name: lastName.trim(), time_zone: deviceTimeZone(), week_start: localeWeekStart() },
      },
    })
    if (error) {
      const failure = toAuthFailure(error, 'unavailable')
      // An email limit (per address, or per hour) only means no new email was sent: answer like
      // any sign-up, so the page never reveals that the address already has an account
      if (failure.code === 'rate_limited') return { status: 'confirm_email' }
      throw failure
    }
    // Email confirmation off (not the case in this project's config): signed in at once
    if (data.session) {
      setAuthState({ status: 'signed_in', userId: data.session.user.id })
      return { status: 'signed_in', student: await supabaseStudentService.getCurrentStudent() }
    }
    return { status: 'confirm_email' }
  },

  async resendConfirmation(email) {
    const { error } = await supabase().auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: appLink(CONFIRMED_LINK) },
    })
    if (error) throw toAuthFailure(error, 'unavailable')
  },

  async requestPasswordReset(email) {
    const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: appLink(RESET_LINK) })
    // Only a network failure is reported. Anything else, an email limit included, gets the same
    // confirmation as a sent email, so nothing says whether the account exists
    if (error) {
      const failure = toAuthFailure(error, 'email_unavailable')
      if (failure.code === 'unavailable') throw failure
    }
  },

  async updatePassword(password) {
    const { error } = await supabase().auth.updateUser({ password })
    if (error) throw toAuthFailure(error, 'session_expired')
    const { userId } = getAuthState()
    if (userId) setAuthState({ status: 'signed_in', userId, passwordRecovery: false })
  },

  async signOut() {
    signingOut = true
    try {
      // `local`: this browser only (other devices stay signed in). The session is removed from
      // storage first, then the refresh token is revoked on the server.
      await supabase().auth.signOut({ scope: 'local' })
    } finally {
      signingOut = false
      setAuthState({ status: 'signed_out', userId: null, signedOutByUser: true })
    }
  },
}
