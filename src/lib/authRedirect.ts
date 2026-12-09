import { ROUTES } from '@/routes/paths'

const AUTH_PATHS: string[] = [ROUTES.LOGIN, ROUTES.SIGNUP, ROUTES.FORGOT_PASSWORD]

/**
 * The page to open after signing in, from the untrusted `?redirect=` value.
 * Only same-app paths are accepted ("/planner?week=…"); anything that could leave the app
 * ("//evil.com", "/\\evil.com", "https://…", "javascript:…") falls back to the Overview,
 * so the sign-in page can't be used as an open redirect.
 */
export function safeRedirectPath(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return ROUTES.OVERVIEW
  // Control characters (incl. tabs/newlines browsers strip) could hide a second slash
  if ([...value].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return ROUTES.OVERVIEW
  try {
    const url = new URL(value, window.location.origin)
    if (url.origin !== window.location.origin) return ROUTES.OVERVIEW
    // Never "return" to a sign-in page
    if (AUTH_PATHS.includes(url.pathname)) return ROUTES.OVERVIEW
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return ROUTES.OVERVIEW
  }
}
