/** Validation for the sign-in, sign-up, forgot-password and reset-password forms (pure, no React). */
import { EMAIL_MAX_LENGTH, EMAIL_PATTERN, NAME_MAX_LENGTH } from '@/lib/validation'
import { MIN_PASSWORD_LENGTH } from '@/services/authService'

/** Same limits as Settings → Profile, so a signed-up name can always be saved there. */
export const AUTH_MAX_LENGTH = {
  firstName: NAME_MAX_LENGTH,
  lastName: NAME_MAX_LENGTH,
  email: EMAIL_MAX_LENGTH,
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
function missingPasswordRules(password: string): string[] {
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

/** A new password and its repeat (sign-up and reset-password). */
function newPasswordErrors({ password, confirmPassword }: { password: string; confirmPassword: string }) {
  const missing = missingPasswordRules(password)
  return {
    password: !password
      ? 'Create a password.'
      : missing.length > 0
        ? `Your password needs ${listText(missing)}.`
        : undefined,
    confirmPassword: !confirmPassword
      ? 'Enter your password again.'
      : confirmPassword !== password
        ? 'The passwords don’t match.'
        : undefined,
  }
}

export function validateSignUp(values: SignUpValues): SignUpErrors {
  const { password, confirmPassword } = newPasswordErrors(values)
  return compact<keyof SignUpValues>({
    firstName: values.firstName.trim() ? undefined : 'Enter your first name.',
    lastName: values.lastName.trim() ? undefined : 'Enter your last name.',
    email: emailError(values.email),
    password,
    confirmPassword,
    acceptedTerms: values.acceptedTerms ? undefined : 'Agree to the Terms and Privacy Policy to create an account.',
  })
}

export interface NewPasswordValues {
  password: string
  confirmPassword: string
}
export type NewPasswordErrors = Partial<Record<keyof NewPasswordValues, string>>

/** The reset-password form: the same rules as on sign-up. */
export function validateNewPassword(values: NewPasswordValues): NewPasswordErrors {
  return compact<keyof NewPasswordValues>(newPasswordErrors(values))
}

export function validateResetEmail(email: string): { email?: string } {
  return compact<'email'>({ email: emailError(email) })
}
