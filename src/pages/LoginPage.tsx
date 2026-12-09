import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Info, Mail } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Toast } from '@/components/ui/Toast'
import { AUTH_MAX_LENGTH, validateSignIn, type SignInErrors } from '@/features/auth/authForm'
import { AuthLayout } from '@/features/auth/AuthLayout'
import { AUTH_ERROR_CLASS, AUTH_LINK_CLASS } from '@/features/auth/authStyles'
import { PasswordInput } from '@/features/auth/PasswordInput'
import { useFirstInvalidFocus } from '@/features/auth/useFirstInvalidFocus'
import { useToast } from '@/hooks/useToast'
import { getDemoSignInEmail, MIN_PASSWORD_LENGTH, signIn, SIGN_IN_ERROR } from '@/services/authService'
import { ROUTES } from '@/routes/paths'

/**
 * Sign in (mock, D-031). On success the auth store changes and `RedirectIfSignedIn` opens the
 * `?redirect=` page (or the Overview), so this page doesn't navigate itself.
 */
export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [demoEmail, setDemoEmail] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLParagraphElement>(null)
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
    } catch {
      setSubmitting(false)
      setPassword('') // keep the email, clear the password
      setSubmitted(false)
      setFormError(SIGN_IN_ERROR)
      requestAnimationFrame(() => errorRef.current?.focus())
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

      <form ref={formRef} method="post" noValidate onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p ref={errorRef} role="alert" tabIndex={-1} className={AUTH_ERROR_CLASS}>
            {formError}
          </p>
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
