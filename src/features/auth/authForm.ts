/** Validation for the sign-in, sign-up and forgot-password forms (pure, no React). */
import { EMAIL_PATTERN, PROFILE_MAX_LENGTH } from '@/features/settings/settingsForm'
import { MIN_PASSWORD_LENGTH } from '@/services/authService'

/** Same limits as Settings → Profile, so a signed-up name can always be saved there. */
export const AUTH_MAX_LENGTH = {
  firstName: PROFILE_MAX_LENGTH.firstName,
  lastName: PROFILE_MAX_LENGTH.lastName,
  email: PROFILE_MAX_LENGTH.email,
  /** Generous; only stops absurd pastes. */
  password: 128,
} as const

export const PASSWORD_RULE_HINT = `At least ${MIN_PASSWORD_LENGTH} characters, with a letter and a number.`

function emailError(email: string): string | undefined {
  const value = email.trim()
  if (!value) return 'Enter your email address.'
  if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email address, e.g. name@university.edu.'
  return undefined
}

/** What a new password still misses, e.g. ["at least 8 characters", "a number"]. Empty = OK. */
export function missingPasswordRules(password: string): string[] {
  const missing: string[] = []
  if (password.length < MIN_PASSWORD_LENGTH) missing.push(`at least ${MIN_PASSWORD_LENGTH} characters`)
  if (!/\p{L}/u.test(password)) missing.push('a letter')
  if (!/\p{N}/u.test(password)) missing.push('a number')
  return missing
}

function listText(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

/** Removes undefined entries, so `Object.keys(errors).length === 0` means valid. */
function compact<T extends string>(errors: Partial<Record<T, string | undefined>>): Partial<Record<T, string>> {
  return Object.fromEntries(Object.entries(errors).filter(([, value]) => value)) as Partial<Record<T, string>>
}

export interface SignInValues {
  email: string
  password: string
}
export type SignInErrors = Partial<Record<keyof SignInValues, string>>

/** Only presence and email format: the password rules are never hinted at on sign-in. */
export function validateSignIn(values: SignInValues): SignInErrors {
  return compact<keyof SignInValues>({
    email: emailError(values.email),
    password: values.password ? undefined : 'Enter your password.',
  })
}

export interface SignUpValues {
  firstName: string
  lastName: string
  email: string
  password: string
  confirmPassword: string
  acceptedTerms: boolean
}
export type SignUpErrors = Partial<Record<keyof SignUpValues, string>>

export function validateSignUp(values: SignUpValues): SignUpErrors {
  const missing = missingPasswordRules(values.password)
  let password: string | undefined
  if (!values.password) password = 'Create a password.'
  else if (missing.length > 0) password = `Your password needs ${listText(missing)}.`

  let confirmPassword: string | undefined
  if (!values.confirmPassword) confirmPassword = 'Enter your password again.'
  else if (values.confirmPassword !== values.password) confirmPassword = 'The passwords don’t match.'

  return compact<keyof SignUpValues>({
    firstName: values.firstName.trim() ? undefined : 'Enter your first name.',
    lastName: values.lastName.trim() ? undefined : 'Enter your last name.',
    email: emailError(values.email),
    password,
    confirmPassword,
    acceptedTerms: values.acceptedTerms ? undefined : 'Agree to the Terms and Privacy Policy to create an account.',
  })
}

export function validateResetEmail(email: string): { email?: string } {
  return compact<'email'>({ email: emailError(email) })
}
