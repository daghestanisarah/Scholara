/**
 * Supabase's email limits (429) never show an error or reveal an account (D-058): sign-up and the
 * password reset answer as if an email was sent; Resend reports `rate_limited` for its calm "wait".
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { isAuthFailure } from '@/services/authErrors'

const LIMIT = { name: 'AuthApiError', status: 429, code: 'over_email_send_rate_limit', message: 'you can only request this after 0 seconds' }
const NETWORK = { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' }

const auth = {
  signUp: vi.fn(),
  resend: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}

vi.mock('@/services/supabase/client', () => ({
  supabase: () => ({ auth }),
  appLink: (path: string) => `http://127.0.0.1:5173${path}`,
  requireUserId: vi.fn(),
  rowsOrThrow: vi.fn(),
}))

const { supabaseAuthService } = await import('@/services/supabase/authService')

const signUpInput = { firstName: 'Nour', lastName: 'Saleh', email: 'nour@example.com', password: 'secret123' }

describe('email limits (429) in supabase mode', () => {
  beforeEach(() => vi.clearAllMocks())

  it('sign-up answers "check your email", as for any sign-up', async () => {
    auth.signUp.mockResolvedValue({ data: { user: null, session: null }, error: LIMIT })
    await expect(supabaseAuthService.signUp(signUpInput)).resolves.toEqual({ status: 'confirm_email' })
  })

  it('sign-up still reports a connection problem', async () => {
    auth.signUp.mockResolvedValue({ data: { user: null, session: null }, error: NETWORK })
    const result = supabaseAuthService.signUp(signUpInput)
    await expect(result).rejects.toSatisfy((error) => isAuthFailure(error, 'unavailable'))
  })

  it('the password reset resolves (same confirmation); only a connection problem rejects', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ data: null, error: LIMIT })
    await expect(supabaseAuthService.requestPasswordReset('nour@example.com')).resolves.toBeUndefined()
    auth.resetPasswordForEmail.mockResolvedValue({ data: null, error: NETWORK })
    await expect(supabaseAuthService.requestPasswordReset('nour@example.com')).rejects.toSatisfy((error) =>
      isAuthFailure(error, 'unavailable'),
    )
  })

  it('Resend reports the limit as `rate_limited` (the button then waits a minute)', async () => {
    auth.resend.mockResolvedValue({ data: null, error: LIMIT })
    await expect(supabaseAuthService.resendConfirmation('nour@example.com')).rejects.toSatisfy((error) =>
      isAuthFailure(error, 'rate_limited'),
    )
    auth.resend.mockResolvedValue({ data: {}, error: null })
    await expect(supabaseAuthService.resendConfirmation('nour@example.com')).resolves.toBeUndefined()
  })
})
