import { useCallback, useEffect, useState, type RefObject } from 'react'

/**
 * Focuses `ref` once React has rendered what was just set (an error or a confirmation that replaces
 * the form). Call the returned function in the same update as that state. After an `await`, React
 * renders in a later task, so a `requestAnimationFrame` could run first and find nothing to focus
 * (the alert of the attempt before is already gone); an effect always runs after the render.
 */
export function useFocusAfterRender(ref: RefObject<HTMLElement | null>): () => void {
  const [requests, setRequests] = useState(0)
  useEffect(() => {
    if (requests > 0) ref.current?.focus()
  }, [requests, ref])
  return useCallback(() => setRequests((count) => count + 1), [])
}
