import { useSyncExternalStore } from 'react'

/**
 * Mock sign-in state (D-031), shared like `useTheme`: one module-level store read with
 * `useSyncExternalStore`. Only a "signed in" flag is kept in localStorage, so a reload keeps the
 * session during development. No email, password or token is ever stored.
 * The real backend replaces the flag with an httpOnly session cookie + a `GET /me` check.
 *
 * The route guards react to this store (they do the redirecting), so pages never race them:
 * signing in → `RedirectIfSignedIn` opens the `?redirect=` page; signing out → `RequireAuth` opens /login.
 */
export type AuthStatus = 'signed_in' | 'signed_out'

export interface AuthState {
  status: AuthStatus
  /** True after the student chose "Sign out" (go to plain /login, not back to this page afterwards). */
  signedOutByUser: boolean
}

export const SESSION_STORAGE_KEY = 'scholara-session'

let state: AuthState | null = null
const listeners = new Set<() => void>()

function readStoredStatus(): AuthStatus {
  try {
    return window.localStorage.getItem(SESSION_STORAGE_KEY) === '1' ? 'signed_in' : 'signed_out'
  } catch {
    return 'signed_out' // storage blocked: start signed out
  }
}

function currentState(): AuthState {
  state ??= { status: readStoredStatus(), signedOutByUser: false }
  return state
}

function publish(next: AuthState) {
  state = next
  listeners.forEach((listener) => listener())
}

/** Signed in or out in another tab: follow it. */
function handleStorage(event: StorageEvent) {
  if (event.key !== SESSION_STORAGE_KEY && event.key !== null) return
  const status = readStoredStatus()
  if (status !== currentState().status) publish({ status, signedOutByUser: status === 'signed_out' })
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', handleStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', handleStorage)
  }
}

/** Called by `authService` only. If storage is blocked the session just doesn't survive a reload. */
export function setAuthStatus(status: AuthStatus) {
  try {
    if (status === 'signed_in') window.localStorage.setItem(SESSION_STORAGE_KEY, '1')
    else window.localStorage.removeItem(SESSION_STORAGE_KEY)
  } catch {
    // ignore
  }
  publish({ status, signedOutByUser: status === 'signed_out' })
}

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, currentState)
}
