/**
 * Signing in, up and out, and the password reset (D-031, amended by D-058). Two implementations,
 * picked at build time (D-053); the pages call the same functions in both:
 * - **mock**: no accounts, tokens or stored passwords. Signing in only flips a "signed in" flag in
 *   localStorage, and the only account is the mock student.
 * - **supabase**: Supabase Auth (email + password, email confirmation, reset links). supabase-js keeps
 *   the session in localStorage (D-058 lists the protections that go with it).
 *
 * `startAuth()` (called once by `main.tsx`) publishes the session to `hooks/useAuth`, which the route
 * guards follow. Never log, store or put a password in a URL, here or in the UI.
 */
import { mockStudent } from '@/data/mock/student'
import { setAuthState } from '@/hooks/useAuth'
import { deviceTimeZone } from '@/lib/timeZone'
import type { Student } from '@/types'
import { AuthFailure, MIN_PASSWORD_LENGTH } from './authErrors'
import { IS_SUPABASE } from './dataSource'
import { mockResponse } from './mockApi'
import { updateStudentProfile } from './studentService'
import { supabaseAuthService } from './supabase/authService'

export {
  AuthFailure,
  EMAIL_NOT_CONFIRMED_ERROR,
  isAuthFailure,
  MIN_PASSWORD_LENGTH,
  SIGN_IN_ERROR,
  type AuthFailureCode,
} from './authErrors'

export interface SignUpInput {
  firstName: string
  lastName: string
  email: string
  password: string
}

/**
 * After sign-up: signed in at once (mock), or waiting for the confirmation link (supabase). The
 * same answer comes for an email that already has an account, or when an email limit stopped the
 * email (supabase), so the page never reveals an account.
 */
export type SignUpResult = { status: 'signed_in'; student: Student } | { status: 'confirm_email' }

/** The auth functions; each data source implements all of them. Failures are `AuthFailure`s. */
export interface AuthService {
  /** Starts following the session (once). Until it is known, `useAuth()` is `loading`. */
  startAuth(): void
  /** The demo account's email, shown on the sign-in page (mock only; null in supabase mode). */
  getDemoSignInEmail(): Promise<string | null>
  /** `invalid_credentials` for a wrong email or password; `email_not_confirmed` only after the right password. */
  signIn(email: string, password: string): Promise<void>
  signUp(input: SignUpInput): Promise<SignUpResult>
  /** Sends the sign-up confirmation email again. `rate_limited` when Supabase's email limit says wait. */
  resendConfirmation(email: string): Promise<void>
  /** Resolves for any email, also when an email limit stopped the email (only a connection problem rejects), so the page never reveals whether an account exists. */
  requestPasswordReset(email: string): Promise<void>
  /** Sets a new password after opening a reset link (`useAuth().passwordRecovery`). */
  updatePassword(password: string): Promise<void>
  signOut(): Promise<void>
}

const SESSION_STORAGE_KEY = 'scholara-session'

function readMockFlag(): boolean {
  try {
    return window.localStorage.getItem(SESSION_STORAGE_KEY) === '1'
  } catch {
    return false // storage blocked: start signed out
  }
}

/** Mock: publishes the flag (and keeps it, unless storage is blocked: then it doesn't survive a reload). */
function setMockSignedIn(signedIn: boolean, signedOutByUser = false) {
  try {
    if (signedIn) window.localStorage.setItem(SESSION_STORAGE_KEY, '1')
    else window.localStorage.removeItem(SESSION_STORAGE_KEY)
  } catch {
    // ignore
  }
  setAuthState(signedIn ? { status: 'signed_in', userId: mockStudent.id } : { status: 'signed_out', userId: null, signedOutByUser })
}

let mockStarted = false

const mockAuthService: AuthService = {
  startAuth() {
    if (mockStarted) return
    mockStarted = true
    setMockSignedIn(readMockFlag())
    // Signed in or out in another tab: follow it
    window.addEventListener('storage', (event) => {
      if (event.key !== SESSION_STORAGE_KEY && event.key !== null) return
      const signedIn = readMockFlag()
      setAuthState(signedIn ? { status: 'signed_in', userId: mockStudent.id } : { status: 'signed_out', userId: null, signedOutByUser: true })
    })
  },

  getDemoSignInEmail() {
    return mockResponse<string | null>(mockStudent.email, 0)
  },

  async signIn(email, password) {
    const matches =
      email.trim().toLowerCase() === mockStudent.email.trim().toLowerCase() && password.length >= MIN_PASSWORD_LENGTH
    await mockResponse(null)
    if (!matches) throw new AuthFailure('invalid_credentials')
    setMockSignedIn(true)
  },

  /**
   * Mock: "creates an account" by renaming the demo student (courses and other mock data stay) and
   * signs in. The password is checked by the form and then dropped.
   */
  async signUp({ firstName, lastName, email }) {
    const { studentNumber, university, faculty, major, academicYear, semester, creditSystem } = mockStudent
    delete mockStudent.avatarUrl // a new account starts without the demo student's photo
    const student = await updateStudentProfile({
      firstName,
      lastName,
      preferredName: '', // a new account has no preferred name yet
      email,
      // Kept from the demo profile: the welcome toast asks the student to check them in Settings
      studentNumber,
      university,
      faculty,
      major,
      academicYear,
      semester,
      timeZone: deviceTimeZone(), // like a real sign-up: the browser's zone (D-068)
      // The demo's courses are in credit hours; the week start stays Monday, like the demo week (D-069)
      creditSystem,
    })
    setMockSignedIn(true)
    return { status: 'signed_in', student }
  },

  async resendConfirmation() {
    await mockResponse(null)
  },

  async requestPasswordReset() {
    await mockResponse(null)
  },

  async updatePassword() {
    await mockResponse(null)
  },

  async signOut() {
    setMockSignedIn(false, true)
  },
}

/** False in mock mode: no email is ever sent (the pages say so). */
export const SENDS_EMAILS = IS_SUPABASE

export const {
  startAuth,
  getDemoSignInEmail,
  signIn,
  signUp,
  resendConfirmation,
  requestPasswordReset,
  updatePassword,
  signOut,
}: AuthService = IS_SUPABASE ? supabaseAuthService : mockAuthService
