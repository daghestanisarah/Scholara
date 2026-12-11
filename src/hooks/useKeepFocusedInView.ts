import { useEffect, type RefObject } from 'react'

/**
 * While focus is inside `ref`, keep that element in view when the visible area shrinks,
 * e.g. when a phone's on-screen keyboard opens under a message box. Browsers usually do
 * this for the focused field alone; this keeps the whole block (field + send button + hint) visible.
 */
export function useKeepFocusedInView(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport ?? window
    const handleResize = () => {
      const el = ref.current
      if (el && el.contains(document.activeElement)) el.scrollIntoView({ block: 'nearest' })
    }
    viewport.addEventListener('resize', handleResize)
    return () => viewport.removeEventListener('resize', handleResize)
  }, [ref])
}
