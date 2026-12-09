import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { loginPath, ROUTES } from '@/routes/paths'

/**
 * Wraps the app shell. Signed out → /login with `?redirect=` set to this exact URL, so signing in
 * returns here. After "Sign out" it goes to plain /login instead.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, signedOutByUser } = useAuth()
  const location = useLocation()
  if (status === 'signed_in') return children
  return (
    <Navigate
      replace
      to={signedOutByUser ? ROUTES.LOGIN : loginPath(`${location.pathname}${location.search}${location.hash}`)}
    />
  )
}
