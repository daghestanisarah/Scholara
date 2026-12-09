/**
 * "Sign out" is an in-app navigation to /login carrying this state, so a page that blocks leaving
 * (Settings with unsaved changes → "Leave without saving?") can stop it first. Signing out
 * happens only once the navigation goes through (`RedirectIfSignedIn` → `SignOutOnArrival`).
 */
export const SIGN_OUT_STATE = { signOut: true } as const

export function isSignOutState(state: unknown): boolean {
  return typeof state === 'object' && state !== null && (state as { signOut?: unknown }).signOut === true
}
