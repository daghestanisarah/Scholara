import { useCallback, useEffect, useRef, useState } from 'react'
import type { ToastMessage } from '@/components/ui/Toast'

/** Success messages (and toasts with `autoHide`) disappear after this long; others stay until dismissed. */
export const TOAST_TIMEOUT_MS = 8000

/** State for one `<Toast>`: a new message replaces the current one (and restarts its timer). */
export function useToast() {
  const [toast, setToast] = useState<(ToastMessage & { id: number }) | null>(null)
  const count = useRef(0)

  const showToast = useCallback((next: ToastMessage | null) => {
    setToast(next && { ...next, id: ++count.current })
  }, [])
  const dismissToast = useCallback(() => setToast(null), [])

  useEffect(() => {
    if (!toast || (toast.tone !== 'success' && !toast.autoHide)) return
    const timer = window.setTimeout(() => setToast(null), TOAST_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [toast])

  return { toast, showToast, dismissToast }
}
