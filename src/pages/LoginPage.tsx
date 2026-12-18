import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Info, Mail, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Toast } from '@/components/ui/Toast'
import { AUTH_MAX_LENGTH, validateSignIn, type SignInErrors } from '@/features/auth/authForm'
import { AuthLayout } from '@/features/auth/AuthLayout'
import { AUTH_ERROR_CLASS, AUTH_LINK_CLASS } from '@/features/auth/authStyles'
import { PasswordInput } from '@/features/auth/PasswordInput'
import { ResendConfirmation } from '@/features/auth/ResendConfirmation'
import { useFirstInvalidFocus } from '@/features/auth/useFirstInvalidFocus'
import { useToast } from '@/hooks/useToast'
import { authLinkProblem } from '@/lib/authLinks'
import { getDemoSignInEmail, isAuthFailure, MIN_PASSWORD_LENGTH, signIn, SIGN_IN_ERROR } from '@/services/authService'
import { ROUTES } from '@/routes/paths'
import { useFocusAfterRender } from '@/features/auth/useFocusAfterRender'

interface FormError {
  message: string
  /** Set after the right password for an unconfirmed account: shows "Resend confirmation email". */
  unconfirmedEmail?: string
}

/**
 * Sign in (D-031, D-058). On success the auth store changes and `RedirectIfSignedIn` opens the
 * `?redirect=` page (or the Overview), so this page doesn't navigate itself. A wrong email or
 * password always gets the same message; "Confirm your email first." only comes after the right
 * password. Sign-up confirmation links lead here (an expired one shows a notice).
 */
export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<FormError | null>(null)
  const linkProblem = authLinkProblem(useLocation().hash)
  const [demoEmail, setDemoEmail] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLParagraphElement>(null)
  const focusError = useFocusAfterRender(errorRef)
  const focusFirstInvalid = useFirstInvalidFocus(formRef)
  const { toast, dismissToast } = useToast() // e.g. "You've signed out."

  useEffect(() => {
    let active = true
    void getDemoSignInEmail().then((value) => {
      if (active) setDemoEmail(value)
    })
    return () => {
      active = false
    }
  }, [])

  const errors: SignInErrors = submitted ? validateSignIn({ email, password }) : {}

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    setSubmitted(true)
    setFormError(null)
    if (Object.keys(validateSignIn({ email, password })).length > 0) {
      focusFirstInvalid()
      return
    }
    setSubmitting(true)
    try {
      await signIn(email, password)
      // Signed in: RedirectIfSignedIn takes over
    } catch (caught) {
      setSubmitting(false)
      setPassword('') // keep the email, clear the password
      setSubmitted(false)
      if (isAuthFailure(caught, 'email_not_confirmed')) setFormError({ message: caught.message, unconfirmedEmail: email.trim() })
      else setFormError({ message: isAuthFailure(caught) ? caught.message : SIGN_IN_ERROR })
      focusError()
    }
  }

  return (
    <AuthLayout title="Sign in" heading="Welcome back" subtitle="Sign in to continue to your study dashboard.">
      {demoEmail && (
        <p className="mb-5 flex items-start gap-2 rounded-control bg-primary-50 px-3 py-2 text-xs text-primary-700">
          <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          <span>
            <span className="font-medium">Demo:</span> sign in with <span className="break-all">{demoEmail}</span> and
            any password of {MIN_PASSWORD_LENGTH}+ characters.
          </span>
        </p>
      )}

      {linkProblem && !formError && (
        <p role="status" className="mb-5 flex items-start gap-2 rounded-control bg-warning-soft px-3 py-2 text-xs text-ink">
          <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0 text-warning" />
          <span>
            {linkProblem === 'expired'
              ? 'That email link has expired or was already used. Sign in to get a new one.'
              : 'That email link didn’t work. Sign in to get a new one.'}
          </span>
        </p>
      )}

      <form ref={formRef} method="post" noValidate onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="space-y-2">
            <p ref={errorRef} role="alert" tabIndex={-1} className={AUTH_ERROR_CLASS}>
              {formError.message}
            </p>
            {formError.unconfirmedEmail && <ResendConfirmation email={formError.unconfirmedEmail} />}
          </div>
        )}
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
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
        />
        <div>
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="current-password"
            maxLength={AUTH_MAX_LENGTH.password}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
          />
          <p className="mt-1.5 text-right text-sm">
            <Link to={ROUTES.FORGOT_PASSWORD} className={AUTH_LINK_CLASS}>
              Forgot password?
            </Link>
          </p>
        </div>
        <Button type="submit" fullWidth loading={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-muted">
        New to Scholara?{' '}
        <Link to={ROUTES.SIGNUP} className={AUTH_LINK_CLASS}>
          Create an account
        </Link>
      </p>

      <Toast toast={toast} onDismiss={dismissToast} />
    </AuthLayout>
  )
}
