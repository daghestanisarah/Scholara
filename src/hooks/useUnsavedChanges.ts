import { useEffect } from 'react'
import { useBlocker, type Blocker } from 'react-router-dom'

/** The open pages with unsaved changes (one at most in practice). */
const unsavedPages = new Set<symbol>()

/** Something unsaved is open: the app must not reload by itself (D-065). */
export function hasUnsavedChanges(): boolean {
  return unsavedPages.size > 0
}

/**
 * Warns before leaving with unsaved changes: in-app links are blocked (show a ConfirmModal while
 * `blocker.state` is `blocked`), and the browser asks before a reload or closing the tab.
 */
export function useUnsavedChanges(unsaved: boolean): Blocker {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => unsaved && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    if (!unsaved) return
    const page = Symbol('unsaved page')
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    unsavedPages.add(page)
    window.addEventListener('beforeunload', warn)
    return () => {
      unsavedPages.delete(page)
      window.removeEventListener('beforeunload', warn)
    }
  }, [unsaved])
  return blocker
}
