import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { PageLoading } from '@/components/layout/PageLoading'
import { useAuth } from '@/hooks/useAuth'
import { loginPath, ROUTES } from '@/routes/paths'

/**
 * Wraps the app shell. Signed out → /login with `?redirect=` set to this exact URL, so signing in
 * returns here. After "Sign out" it goes to plain /login instead. While the session is still being
 * checked (supabase mode, a moment on load) nothing is shown, so no page flashes before /login.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, signedOutByUser } = useAuth()
  const location = useLocation()
  if (status === 'signed_in') return children
  if (status === 'loading') return <PageLoading />
  return (
    <Navigate
      replace
      to={signedOutByUser ? ROUTES.LOGIN : loginPath(`${location.pathname}${location.search}${location.hash}`)}
    />
  )
}
