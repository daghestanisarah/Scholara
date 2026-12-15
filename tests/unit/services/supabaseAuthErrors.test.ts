import { describe, expect, it } from 'vitest'
import { AuthFailure, EMAIL_NOT_CONFIRMED_ERROR, SIGN_IN_ERROR } from '@/services/authErrors'
import { toAuthFailure } from '@/services/supabase/authErrors'

describe('Supabase Auth errors → messages the pages show (D-058)', () => {
  it('maps the known codes', () => {
    expect(toAuthFailure({ code: 'invalid_credentials', status: 400 }, 'unavailable')).toMatchObject({
      code: 'invalid_credentials',
      message: SIGN_IN_ERROR,
    })
    expect(toAuthFailure({ code: 'email_not_confirmed', status: 400 }, 'unavailable').message).toBe(EMAIL_NOT_CONFIRMED_ERROR)
    expect(toAuthFailure({ code: 'over_email_send_rate_limit', status: 429 }, 'unavailable').code).toBe('rate_limited')
    expect(toAuthFailure({ code: 'same_password', status: 422 }, 'unavailable').code).toBe('same_password')
    expect(toAuthFailure({ code: 'email_exists', status: 422 }, 'unavailable').code).toBe('email_unavailable')
  })

  it('uses the status, then the fallback, never the raw server message', () => {
    expect(toAuthFailure({ status: 429 }, 'unavailable').code).toBe('rate_limited')
    expect(toAuthFailure({ name: 'AuthRetryableFetchError', status: 0 }, 'invalid_credentials').code).toBe('unavailable')
    const unknown = toAuthFailure({ code: 'user_banned', status: 400 }, 'invalid_credentials')
    expect(unknown).toBeInstanceOf(AuthFailure)
    expect(unknown.message).toBe(SIGN_IN_ERROR)
  })
})
