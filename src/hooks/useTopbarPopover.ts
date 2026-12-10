import { useSyncExternalStore } from 'react'

/** The top bar's popovers. The desktop and the mobile search each have their own dropdown. */
export type TopbarPopover = 'notifications' | 'profile' | 'search-desktop' | 'search-mobile'

interface TopbarPopoverState {
  name: TopbarPopover
  /** The page (history entry) it was opened on: any navigation closes it. */
  locationKey: string
}

/**
 * Which top-bar popover is open (only one at a time). A tiny shared store, like `useAuth` and
 * `useTheme`, so a page can open one too, e.g. the Overview's "3 more in notifications" (D-033).
 */
let state: TopbarPopoverState | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Opens `name` for the page with `locationKey` (closes any other popover); null closes it. */
export function setTopbarPopover(next: TopbarPopoverState | null) {
  state = next
  listeners.forEach((listener) => listener())
}

/** The open popover for the page with `locationKey`, or null. */
export function useTopbarPopover(locationKey: string): TopbarPopover | null {
  const current = useSyncExternalStore(subscribe, () => state)
  return current?.locationKey === locationKey ? current.name : null
}
