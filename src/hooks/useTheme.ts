import { useSyncExternalStore } from 'react'
import {
  applyTheme,
  readStoredPreference,
  resolveTheme,
  storePreference,
  systemDarkQuery,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from '@/lib/theme'

/**
 * One module-level store for the theme, so every `useTheme()` (Settings, profile menu, …)
 * shows the same value without a context provider. It listens to the OS setting while
 * anything is subscribed, so 'system' follows a live change.
 */
interface ThemeState {
  preference: ThemePreference
  resolvedTheme: ResolvedTheme
}

let state: ThemeState | null = null
const listeners = new Set<() => void>()

function currentState(): ThemeState {
  if (!state) {
    const preference = readStoredPreference()
    state = { preference, resolvedTheme: resolveTheme(preference) }
    applyTheme(state.resolvedTheme) // normally already set by the script in index.html
  }
  return state
}

function update(preference: ThemePreference) {
  state = { preference, resolvedTheme: resolveTheme(preference) }
  applyTheme(state.resolvedTheme)
  listeners.forEach((listener) => listener())
}

function handleSystemChange() {
  const { preference } = currentState()
  if (preference === 'system') update('system')
}

/** Another tab changed the theme: follow it. */
function handleStorage(event: StorageEvent) {
  if (event.key === THEME_STORAGE_KEY) update(readStoredPreference())
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    systemDarkQuery().addEventListener('change', handleSystemChange)
    window.addEventListener('storage', handleStorage)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      systemDarkQuery().removeEventListener('change', handleSystemChange)
      window.removeEventListener('storage', handleStorage)
    }
  }
}

/** Sets and saves the theme for this device. */
export function setThemePreference(preference: ThemePreference) {
  storePreference(preference)
  update(preference)
}

export function useTheme(): ThemeState & { setPreference: (preference: ThemePreference) => void } {
  const snapshot = useSyncExternalStore(subscribe, currentState)
  return { ...snapshot, setPreference: setThemePreference }
}
