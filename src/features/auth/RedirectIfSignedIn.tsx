import { Navigate, Outlet, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { safeRedirectPath } from '@/lib/authRedirect'
import { REDIRECT_PARAM } from '@/routes/paths'

/**
 * Layout route for the sign-in pages. Signed in (already, or just now on this page) → the
 * `?redirect=` page when it is a safe in-app path, otherwise the Overview.
 */
export function RedirectIfSignedIn() {
  const { status } = useAuth()
  const [searchParams] = useSearchParams()
  if (status === 'signed_in') return <Navigate replace to={safeRedirectPath(searchParams.get(REDIRECT_PARAM))} />
  return <Outlet />
}
