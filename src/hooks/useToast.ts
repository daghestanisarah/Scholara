import { useCallback, useEffect, useRef, useState } from 'react'
import type { ToastMessage } from '@/components/ui/Toast'

/** Success messages (and toasts with `autoHide`) disappear after this long; others stay until dismissed. */
export const TOAST_TIMEOUT_MS = 8000

/** A toast for the next page that mounts a `useToast()` (e.g. "You've signed out." on the sign-in page). */
let queued: ToastMessage | null = null

/** Shows `message` on the next page that opens (null cancels it), e.g. right before signing out. */
export function queueToast(message: ToastMessage | null) {
  queued = message
}

/**
 * State for one `<Toast>`: a new message replaces the current one (and restarts its timer).
 * On mount it shows a toast queued with `queueToast` before the navigation.
 */
export function useToast() {
  const [toast, setToast] = useState<(ToastMessage & { id: number }) | null>(null)
  const count = useRef(0)

  const showToast = useCallback((next: ToastMessage | null) => {
    setToast(next && { ...next, id: ++count.current })
  }, [])

  useEffect(() => {
    if (!queued) return
    showToast(queued)
    queued = null
  }, [showToast])
  const dismissToast = useCallback(() => setToast(null), [])

  useEffect(() => {
    if (!toast || (toast.tone !== 'success' && !toast.autoHide)) return
    const timer = window.setTimeout(() => setToast(null), TOAST_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [toast])

  return { toast, showToast, dismissToast }
}
