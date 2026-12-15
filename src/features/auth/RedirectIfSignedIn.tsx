import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import { PageLoading } from '@/components/layout/PageLoading'
import { useAuth } from '@/hooks/useAuth'
import { safeRedirectPath } from '@/lib/authRedirect'
import { REDIRECT_PARAM } from '@/routes/paths'
import { isSignOutState } from './signOutNavigation'
import { SignOutOnArrival } from './SignOutOnArrival'

/**
 * Layout route for the sign-in pages. Signed in (already, or just now on this page) → the
 * `?redirect=` page when it is a safe in-app path, otherwise the Overview. Exception: the profile
 * menu's "Sign out" navigation (see `signOutNavigation.ts`) signs out here instead.
 */
export function RedirectIfSignedIn() {
  const { status } = useAuth()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  if (status === 'loading') return <PageLoading />
  if (status === 'signed_in' && isSignOutState(location.state)) return <SignOutOnArrival />
  if (status === 'signed_in') return <Navigate replace to={safeRedirectPath(searchParams.get(REDIRECT_PARAM))} />
  return <Outlet />
}
