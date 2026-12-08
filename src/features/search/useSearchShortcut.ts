import { useEffect, useRef } from 'react'

/** "⌘K" on Apple devices, "Ctrl K" elsewhere (for the hint in the field). */
export const SEARCH_SHORTCUT_LABEL =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K'

/** For the field's `aria-keyshortcuts`. */
export const SEARCH_SHORTCUT_ARIA = '/ Control+K Meta+K'

function isTypingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

/**
 * Calls `onTrigger` for "/" or Ctrl/⌘+K anywhere in the app (D-029), except while typing in a field
 * or while a dialog is open.
 */
export function useSearchShortcut(onTrigger: () => void): void {
  const trigger = useRef(onTrigger)
  useEffect(() => {
    trigger.current = onTrigger
  })

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey) return
      const slash = event.key === '/' && !event.ctrlKey && !event.metaKey
      const commandK = event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey) && !event.shiftKey
      if (!slash && !commandK) return
      if (isTypingIn(event.target) || document.querySelector('dialog[open]')) return
      event.preventDefault()
      trigger.current()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])
}
