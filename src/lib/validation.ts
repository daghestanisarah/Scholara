/** Validation rules shared by several forms (Settings, sign-in pages, Study Materials links; D-035). */

/** Longest first/last/preferred name (Settings profile and sign-up). */
export const NAME_MAX_LENGTH = 50

/** Longest email address (RFC 5321 limit; Settings profile and the sign-in pages). */
export const EMAIL_MAX_LENGTH = 254

/** A simple "something@something.tld" check; the real check is the confirmation email later. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * "example.com/page" → "https://example.com/page". Returns null if it isn't a web address
 * (only http/https, and the host needs a dot, e.g. not "notes").
 */
export function normalizeUrl(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed || /\s/.test(trimmed)) return null
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname.includes('.') || url.hostname.startsWith('.') || url.hostname.endsWith('.')) return null
    return url.href
  } catch {
    return null
  }
}
