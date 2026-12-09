import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, MailCheck, Mail } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { AUTH_MAX_LENGTH, validateResetEmail } from '@/features/auth/authForm'
import { AuthLayout } from '@/features/auth/AuthLayout'
import { AUTH_LINK_CLASS } from '@/features/auth/authStyles'
import { useFirstInvalidFocus } from '@/features/auth/useFirstInvalidFocus'
import { requestPasswordReset } from '@/services/authService'
import { ROUTES } from '@/routes/paths'

/** Forgot password (mock): the same confirmation for every email, so nobody can test which accounts exist. */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const focusFirstInvalid = useFirstInvalidFocus(formRef)
  const confirmationRef = useRef<HTMLDivElement>(null)

  const errors = submitted ? validateResetEmail(email) : {}

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    setSubmitted(true)
    if (validateResetEmail(email).email) {
      focusFirstInvalid()
      return
    }
    setSubmitting(true)
    await requestPasswordReset(email.trim())
    setSent(true)
    requestAnimationFrame(() => confirmationRef.current?.focus())
  }

  return (
    <AuthLayout
      title="Reset password"
      heading="Reset your password"
      subtitle="Enter the email you signed up with and we’ll send you a reset link."
    >
      {sent ? (
        <div ref={confirmationRef} tabIndex={-1} role="status" className="text-center focus:outline-none">
          <MailCheck aria-hidden="true" className="mx-auto size-10 text-primary-600" />
          <p className="mt-3 text-sm text-ink">If an account exists for that email, we’ve sent a reset link.</p>
          <p className="mt-1 text-xs text-ink-muted">Demo: no email is sent.</p>
        </div>
      ) : (
        <form ref={formRef} method="post" noValidate onSubmit={handleSubmit} className="space-y-4">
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
          <Button type="submit" fullWidth loading={submitting}>
            {submitting ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
      )}

      <p className="mt-6 text-center text-sm">
        <Link to={ROUTES.LOGIN} className={`${AUTH_LINK_CLASS} inline-flex items-center gap-1`}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
