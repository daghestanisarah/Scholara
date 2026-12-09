import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { queueToast } from '@/hooks/useToast'
import { ROUTES } from '@/routes/paths'
import { signOut } from '@/services/authService'

/**
 * Rendered by `RedirectIfSignedIn` when the profile menu's "Sign out" navigation arrives at /login
 * (i.e. no page blocked it). Signs out, queues the toast for the sign-in page and drops the
 * sign-out state from the history entry, so Back/Forward can't sign out again.
 */
export function SignOutOnArrival() {
  const navigate = useNavigate()
  useEffect(() => {
    queueToast({ tone: 'success', message: 'You’ve signed out.' })
    void signOut()
    void navigate(ROUTES.LOGIN, { replace: true })
  }, [navigate])
  return null
}
