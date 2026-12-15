import { useSyncExternalStore } from 'react'

/**
 * The sign-in state (D-031), shared like `useTheme`: one module-level store read with
 * `useSyncExternalStore`. It doesn't know the data source: `authService.startAuth()` (called once
 * from `main.tsx`) watches the session and publishes it here with `setAuthState`:
 * - mock: a "signed in" flag in localStorage (no email, password or token);
 * - supabase: the Supabase session (D-031 as amended by D-058), checked before anything shows.
 *
 * The route guards react to this store (they do the redirecting), so pages never race them:
 * signing in → `RedirectIfSignedIn` opens the `?redirect=` page; signing out → `RequireAuth` opens /login.
 *
 * Shared stores that hold the student's data (`useCurrentStudent`, `useNotifications`) register a
 * reset with `onAccountChange`, so nothing of one account is shown to the next one in the same tab.
 */
export type AuthStatus = 'loading' | 'signed_in' | 'signed_out'

export interface AuthState {
  /** `loading` until the data source has said whether there is a session (the guards wait). */
  status: AuthStatus
  /** The signed-in account (supabase: the user id; mock: a fixed id). Null when signed out. */
  userId: string | null
  /** True after the student chose "Sign out" (go to plain /login, not back to this page afterwards). */
  signedOutByUser: boolean
  /** True after opening a password-reset link in this tab (`/reset-password` shows its form). */
  passwordRecovery: boolean
}

export interface AuthUpdate {
  status: Exclude<AuthStatus, 'loading'>
  userId: string | null
  signedOutByUser?: boolean
  passwordRecovery?: boolean
}

let state: AuthState = { status: 'loading', userId: null, signedOutByUser: false, passwordRecovery: false }
const listeners = new Set<() => void>()
const accountChangeHandlers = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Called by `authService` only. When the account changes (signed out, or another account signed
 * in, e.g. in another tab), the registered stores are reset before the guards react.
 */
export function setAuthState(update: AuthUpdate) {
  const userId = update.status === 'signed_in' ? update.userId : null
  const next: AuthState = {
    status: update.status,
    userId,
    signedOutByUser: update.status === 'signed_out' && (update.signedOutByUser ?? false),
    passwordRecovery: userId !== null && (update.passwordRecovery ?? (userId === state.userId && state.passwordRecovery)),
  }
  if (
    next.status === state.status &&
    next.userId === state.userId &&
    next.signedOutByUser === state.signedOutByUser &&
    next.passwordRecovery === state.passwordRecovery
  ) {
    return
  }
  const accountChanged = state.userId !== null && state.userId !== userId
  state = next
  // The stores are cleared before anything re-renders, and reload (if still shown) for the new account
  if (accountChanged) accountChangeHandlers.forEach((reset) => reset())
  listeners.forEach((listener) => listener())
}

/** The current state, outside React (e.g. a service checking who is signed in). */
export function getAuthState(): AuthState {
  return state
}

/**
 * Registers a reset for a store holding the student's data. It runs when the signed-in account
 * signs out or is replaced by another one. Returns a function that unregisters it.
 */
export function onAccountChange(reset: () => void): () => void {
  accountChangeHandlers.add(reset)
  return () => accountChangeHandlers.delete(reset)
}

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, () => state)
}
