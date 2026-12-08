/**
 * Light / dark theme.
 * The student's choice is a per-device display preference, so it lives in localStorage
 * (not in the account data behind the services). `index.html` applies it before React renders
 * (keep its inline script in sync with these names); `useTheme()` changes it afterwards.
 */

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'

export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'scholara-theme'
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'system'

const DARK_QUERY = '(prefers-color-scheme: dark)'

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system'
}

/** The saved choice, or the default when nothing (valid) is saved or storage is blocked. */
export function readStoredPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isThemePreference(stored) ? stored : DEFAULT_THEME_PREFERENCE
  } catch {
    return DEFAULT_THEME_PREFERENCE
  }
}

/** Saves the choice. Returns false if the browser blocks storage (the theme still applies for this visit). */
export function storePreference(preference: ThemePreference): boolean {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference)
    return true
  } catch {
    return false
  }
}

/** The OS setting as a media query (for 'system'). */
export function systemDarkQuery(): MediaQueryList {
  return window.matchMedia(DARK_QUERY)
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === 'system') return systemDarkQuery().matches ? 'dark' : 'light'
  return preference
}

/** Sets `data-theme` on <html>; index.css switches the color tokens and `color-scheme` from it. */
export function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.dataset.theme = theme
}

/** Options for the theme pickers (Settings and the profile menu), in display order. */
export const THEME_OPTIONS: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]
