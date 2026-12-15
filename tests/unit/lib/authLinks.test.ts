import { describe, expect, it } from 'vitest'
import { authLinkProblem } from '@/lib/authLinks'

describe('authLinkProblem (what an email link brought back, D-058)', () => {
  it('is null without an error (no hash, or the tokens of a working link)', () => {
    expect(authLinkProblem('')).toBeNull()
    expect(authLinkProblem('#settings-profile')).toBeNull()
    expect(authLinkProblem('#access_token=abc&expires_in=3600&refresh_token=def&token_type=bearer&type=recovery')).toBeNull()
  })

  it('tells an expired or used link from other link errors', () => {
    expect(
      authLinkProblem('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'),
    ).toBe('expired')
    expect(authLinkProblem('error=server_error&error_code=unexpected_failure')).toBe('invalid')
    expect(authLinkProblem('#error=access_denied')).toBe('invalid')
  })
})
