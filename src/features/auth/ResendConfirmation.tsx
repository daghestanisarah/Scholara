import { useState } from 'react'
import { MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { isAuthFailure, resendConfirmation } from '@/services/authService'

/**
 * "Resend confirmation email" (D-058): under "Confirm your email first." on sign-in and on the
 * sign-up "Check your email" screen. Supabase limits how often an email can be sent; that limit
 * comes back as a message here. Says it was sent even for an unknown email (nothing is revealed).
 */
export function ResendConfirmation({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)

  const resend = async () => {
    setState('sending')
    setError(null)
    try {
      await resendConfirmation(email)
      setState('sent')
    } catch (caught) {
      setState('idle')
      setError(isAuthFailure(caught) ? caught.message : 'The email couldn’t be sent. Try again.')
    }
  }

  return (
    <div className="space-y-2">
      <Button variant="secondary" size="sm" fullWidth loading={state === 'sending'} onClick={resend}>
        {state === 'sending' ? 'Sending…' : 'Resend confirmation email'}
      </Button>
      <p role="status" className="text-xs text-ink-muted empty:hidden">
        {state === 'sent' && (
          <span className="inline-flex items-center gap-1.5">
            <MailCheck aria-hidden="true" className="size-3.5 shrink-0 text-success" />
            Sent. Check your inbox and spam folder.
          </span>
        )}
      </p>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
