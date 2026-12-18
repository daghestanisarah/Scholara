import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Link2Off } from 'lucide-react'
import { PageLoading } from '@/components/layout/PageLoading'
import { Button } from '@/components/ui/Button'
import {
  AUTH_MAX_LENGTH,
  PASSWORD_RULE_HINT,
  validateNewPassword,
  type NewPasswordErrors,
  type NewPasswordValues,
} from '@/features/auth/authForm'
import { AuthLayout } from '@/features/auth/AuthLayout'
import { AUTH_ERROR_CLASS, AUTH_LINK_CLASS } from '@/features/auth/authStyles'
import { PasswordInput } from '@/features/auth/PasswordInput'
import { useFirstInvalidFocus } from '@/features/auth/useFirstInvalidFocus'
import { useAuth } from '@/hooks/useAuth'
import { queueToast } from '@/hooks/useToast'
import { authLinkProblem } from '@/lib/authLinks'
import { ROUTES } from '@/routes/paths'
import { isAuthFailure, updatePassword } from '@/services/authService'
import { useFocusAfterRender } from '@/features/auth/useFocusAfterRender'

const EMPTY: NewPasswordValues = { password: '', confirmPassword: '' }

/**
 * Where a password-reset email's link leads (D-058). The link signs the student in for this purpose
 * (`useAuth().passwordRecovery`), so this page sits outside both route guards. It shows:
 * - the new-password form after opening a valid link; saving opens the Overview;
 * - "expired or already used" for a bad link, or when opened without one (always in mock mode);
 * - a short note when the student is signed in normally.
 */
export default function ResetPasswordPage() {
  const { status, passwordRecovery } = useAuth()
  const linkProblem = authLinkProblem(useLocation().hash)

  if (status === 'loading') return <PageLoading />
  if (status === 'signed_in' && passwordRecovery) return <NewPasswordForm />

  return (
    <AuthLayout
      title="Reset password"
      heading={status === 'signed_in' ? 'You’re signed in' : 'This link can’t be used'}
      subtitle={
        status === 'signed_in'
          ? 'To reset your password, sign out and choose “Forgot password?” on the sign-in page.'
          : linkProblem === 'expired' || !linkProblem
            ? 'Password reset links work once and expire after an hour. Request a new one.'
            : 'The link didn’t work. Request a new one.'
      }
    >
      <div className="text-center">
        <Link2Off aria-hidden="true" className="mx-auto size-10 text-ink-muted" />
      </div>
      <p className="mt-6 text-center text-sm">
        {status === 'signed_in' ? (
          <Link to={ROUTES.OVERVIEW} className={`${AUTH_LINK_CLASS} inline-flex items-center gap-1`}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            Go to the Overview
          </Link>
        ) : (
          <Link to={ROUTES.FORGOT_PASSWORD} className={AUTH_LINK_CLASS}>
            Request a new link
          </Link>
        )}
      </p>
    </AuthLayout>
  )
}

function NewPasswordForm() {
  const navigate = useNavigate()
  const [values, setValues] = useState<NewPasswordValues>(EMPTY)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLParagraphElement>(null)
  const focusError = useFocusAfterRender(errorRef)
  const focusFirstInvalid = useFirstInvalidFocus(formRef)

  const errors: NewPasswordErrors = submitted ? validateNewPassword(values) : {}
  const set = (key: keyof NewPasswordValues, value: string) => setValues((current) => ({ ...current, [key]: value }))

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    setSubmitted(true)
    setFormError(null)
    if (Object.keys(validateNewPassword(values)).length > 0) {
      focusFirstInvalid()
      return
    }
    setSubmitting(true)
    try {
      await updatePassword(values.password)
      queueToast({ tone: 'success', message: 'Your password has been changed.' })
      void navigate(ROUTES.OVERVIEW, { replace: true })
    } catch (caught) {
      setSubmitting(false)
      setFormError(isAuthFailure(caught) ? caught.message : 'Your password couldn’t be changed. Try again.')
      focusError()
    }
  }

  return (
    <AuthLayout title="Choose a new password" heading="Choose a new password" subtitle="You’ll stay signed in on this device.">
      <form ref={formRef} method="post" noValidate onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p ref={errorRef} role="alert" tabIndex={-1} className={AUTH_ERROR_CLASS}>
            {formError}
          </p>
        )}
        <PasswordInput
          label="New password"
          name="password"
          autoComplete="new-password"
          maxLength={AUTH_MAX_LENGTH.password}
          value={values.password}
          onChange={(event) => set('password', event.target.value)}
          hint={PASSWORD_RULE_HINT}
          error={errors.password}
        />
        <PasswordInput
          label="Confirm new password"
          name="confirmPassword"
          autoComplete="new-password"
          maxLength={AUTH_MAX_LENGTH.password}
          value={values.confirmPassword}
          onChange={(event) => set('confirmPassword', event.target.value)}
          error={errors.confirmPassword}
        />
        <Button type="submit" fullWidth loading={submitting}>
          {submitting ? 'Saving…' : 'Save new password'}
        </Button>
      </form>
    </AuthLayout>
  )
}
