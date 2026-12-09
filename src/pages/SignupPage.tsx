import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import {
  AUTH_MAX_LENGTH,
  PASSWORD_RULE_HINT,
  validateSignUp,
  type SignUpErrors,
  type SignUpValues,
} from '@/features/auth/authForm'
import { AuthLayout } from '@/features/auth/AuthLayout'
import { AUTH_ERROR_CLASS, AUTH_LINK_CLASS } from '@/features/auth/authStyles'
import { PasswordInput } from '@/features/auth/PasswordInput'
import { useFirstInvalidFocus } from '@/features/auth/useFirstInvalidFocus'
import { setCurrentStudent } from '@/hooks/useCurrentStudent'
import { queueToast } from '@/hooks/useToast'
import { signUp } from '@/services/authService'
import { ROUTES, SETTINGS_ANCHOR, settingsPath } from '@/routes/paths'

const EMPTY: SignUpValues = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  acceptedTerms: false,
}

/**
 * Create an account (mock, D-031): renames the demo student and signs in. `RedirectIfSignedIn`
 * then opens the Overview, which shows the welcome toast queued here.
 */
export default function SignupPage() {
  const navigate = useNavigate()
  const [values, setValues] = useState<SignUpValues>(EMPTY)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLParagraphElement>(null)
  const focusFirstInvalid = useFirstInvalidFocus(formRef)

  const errors: SignUpErrors = submitted ? validateSignUp(values) : {}
  const set = <K extends keyof SignUpValues>(key: K, value: SignUpValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    setSubmitted(true)
    setFormError(null)
    if (Object.keys(validateSignUp(values)).length > 0) {
      focusFirstInvalid()
      return
    }
    setSubmitting(true)
    const firstName = values.firstName.trim()
    // Queued before signing in: the Overview opens as soon as the auth state changes
    queueToast({
      tone: 'success',
      message: `Welcome to Scholara, ${firstName}!`,
      action: { label: 'Complete your profile', onClick: () => navigate(settingsPath(SETTINGS_ANCHOR.profile)) },
    })
    try {
      const student = await signUp({
        firstName,
        lastName: values.lastName.trim(),
        email: values.email.trim(),
        password: values.password,
      })
      setCurrentStudent(student) // top bar, profile menu and Settings show the new name
    } catch (error) {
      queueToast(null)
      setSubmitting(false)
      setFormError(error instanceof Error ? error.message : 'Your account couldn’t be created. Try again.')
      requestAnimationFrame(() => errorRef.current?.focus())
    }
  }

  return (
    <AuthLayout title="Create account" heading="Create your account" subtitle="Plan your studies and never miss a deadline.">
      <form ref={formRef} method="post" noValidate onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p ref={errorRef} role="alert" tabIndex={-1} className={AUTH_ERROR_CLASS}>
            {formError}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="First name"
            name="firstName"
            autoComplete="given-name"
            maxLength={AUTH_MAX_LENGTH.firstName}
            value={values.firstName}
            onChange={(event) => set('firstName', event.target.value)}
            error={errors.firstName}
          />
          <Input
            label="Last name"
            name="lastName"
            autoComplete="family-name"
            maxLength={AUTH_MAX_LENGTH.lastName}
            value={values.lastName}
            onChange={(event) => set('lastName', event.target.value)}
            error={errors.lastName}
          />
        </div>
        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          icon={Mail}
          maxLength={AUTH_MAX_LENGTH.email}
          value={values.email}
          onChange={(event) => set('email', event.target.value)}
          error={errors.email}
        />
        <PasswordInput
          label="Password"
          name="password"
          autoComplete="new-password"
          maxLength={AUTH_MAX_LENGTH.password}
          value={values.password}
          onChange={(event) => set('password', event.target.value)}
          hint={PASSWORD_RULE_HINT}
          error={errors.password}
        />
        <PasswordInput
          label="Confirm password"
          name="confirmPassword"
          autoComplete="new-password"
          maxLength={AUTH_MAX_LENGTH.password}
          value={values.confirmPassword}
          onChange={(event) => set('confirmPassword', event.target.value)}
          error={errors.confirmPassword}
        />

        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              name="acceptedTerms"
              checked={values.acceptedTerms}
              onChange={(event) => set('acceptedTerms', event.target.checked)}
              aria-invalid={errors.acceptedTerms ? true : undefined}
              aria-describedby={errors.acceptedTerms ? 'signup-terms-message' : undefined}
              className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary-600"
            />
            I agree to the Terms and Privacy Policy
          </label>
          {errors.acceptedTerms && (
            <p id="signup-terms-message" className="mt-1.5 text-xs text-danger">
              {errors.acceptedTerms}
            </p>
          )}
        </div>

        <Button type="submit" fullWidth loading={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-muted">
        Already have an account?{' '}
        <Link to={ROUTES.LOGIN} className={AUTH_LINK_CLASS}>
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
