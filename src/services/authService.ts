/**
 * MOCK authentication (D-031). There are no accounts, tokens or stored passwords: signing in only
 * flips the shared "signed in" flag (`hooks/useAuth`), and the only account is the mock student.
 *
 * What the real backend will do instead (the UI calls these same functions, so only this file changes):
 * - `signIn`  → POST /auth/login over HTTPS. The server checks the password hash and answers with an
 *   httpOnly, Secure, SameSite session cookie, so JavaScript never sees a token. Rate limiting and
 *   lockouts happen on the server. The error stays generic.
 * - `signUp`  → POST /auth/register (server-side password rules, email verification), then the same cookie.
 * - `requestPasswordReset` → POST /auth/password-reset: always "ok", the server emails a one-time link.
 * - `signOut` → POST /auth/logout, which clears the cookie on the server.
 * - On startup, `GET /me` decides whether the student is signed in (instead of the localStorage flag).
 * Never log, store or put a password in a URL, here or in the UI.
 */
import { mockStudent } from '@/data/mock/student'
import { setAuthStatus } from '@/hooks/useAuth'
import type { Student } from '@/types'
import { mockResponse } from './mockApi'
import { updateStudentProfile } from './studentService'

/** Shown for every failed sign-in: never say whether the email or the password was wrong. */
export const SIGN_IN_ERROR = 'Email or password is incorrect.'

/** Minimum password length (the mock accepts any password this long for the demo account). */
export const MIN_PASSWORD_LENGTH = 8

/** Mock: the email of the one demo account, shown on the sign-in page. */
export function getDemoSignInEmail(): Promise<string> {
  return mockResponse(mockStudent.email, 0)
}

export async function signIn(email: string, password: string): Promise<void> {
  const matches =
    email.trim().toLowerCase() === mockStudent.email.trim().toLowerCase() && password.length >= MIN_PASSWORD_LENGTH
  await mockResponse(null)
  if (!matches) throw new Error(SIGN_IN_ERROR)
  setAuthStatus('signed_in')
}

export interface SignUpInput {
  firstName: string
  lastName: string
  email: string
  password: string
}

/**
 * Mock: "creates an account" by renaming the demo student (courses and other mock data stay) and
 * signs in. The password is checked by the form and then dropped. Returns the updated student.
 */
export async function signUp({ firstName, lastName, email }: SignUpInput): Promise<Student> {
  const { studentNumber, university, faculty, major, academicYear, semester } = mockStudent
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
  })
  setAuthStatus('signed_in')
  return student
}

/** Always succeeds, so the page never reveals whether an account exists for an email. */
export async function requestPasswordReset(_email: string): Promise<void> {
  await mockResponse(null)
}

export async function signOut(): Promise<void> {
  setAuthStatus('signed_out')
}
