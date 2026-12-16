import { useEffect, useState } from 'react'
import { Clock, MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { isAuthFailure, resendConfirmation } from '@/services/authService'

/** How long the button stays disabled after Supabase's email limit said "wait". */
export const RESEND_WAIT_SECONDS = 60

export const RESEND_WAIT_MESSAGE = 'Please wait a minute before asking for another email.'

type ResendState = 'idle' | 'sending' | 'sent' | 'waiting'

/**
 * "Resend confirmation email" (D-058): under "Confirm your email first." on sign-in and on the
 * sign-up "Check your email" screen. When Supabase's email limit answers (429), it shows a calm
 * "Please wait a minute…" and disables the button for that minute: never an error. Says it was sent
 * even for an unknown email (nothing is revealed).
 */
export function ResendConfirmation({ email }: { email: string }) {
  const [state, setState] = useState<ResendState>('idle')
  const [error, setError] = useState<string | null>(null)

  // The wait ends by itself after a minute
  useEffect(() => {
    if (state !== 'waiting') return
    const timer = window.setTimeout(() => setState('idle'), RESEND_WAIT_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [state])

  const resend = async () => {
    setState('sending')
    setError(null)
    try {
      await resendConfirmation(email)
      setState('sent')
    } catch (caught) {
      if (isAuthFailure(caught, 'rate_limited')) {
        setState('waiting')
        return
      }
      setState('idle')
      setError(isAuthFailure(caught) ? caught.message : 'The email couldn’t be sent. Try again.')
    }
  }

  return (
    <div className="space-y-2">
      <Button
        variant="secondary"
        size="sm"
        fullWidth
        loading={state === 'sending'}
        disabled={state === 'waiting'}
        onClick={resend}
      >
        {state === 'sending' ? 'Sending…' : 'Resend confirmation email'}
      </Button>
      <p role="status" className="text-xs text-ink-muted empty:hidden">
        {state === 'sent' && (
          <span className="inline-flex items-center gap-1.5">
            <MailCheck aria-hidden="true" className="size-3.5 shrink-0 text-success" />
            Sent. Check your inbox and spam folder.
          </span>
        )}
        {state === 'waiting' && (
          <span className="inline-flex items-center gap-1.5">
            <Clock aria-hidden="true" className="size-3.5 shrink-0" />
            {RESEND_WAIT_MESSAGE}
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
