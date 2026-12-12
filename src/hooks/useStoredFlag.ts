import { useState } from 'react'

/** The strings stored for on and off (default "on"/"off"). */
export interface StoredFlagValues {
  on: string
  off: string
}

const ON_OFF: StoredFlagValues = { on: 'on', off: 'off' }

function read(key: string, defaultValue: boolean, values: StoredFlagValues): boolean {
  try {
    const stored = window.localStorage.getItem(key)
    if (stored === values.on) return true
    if (stored === values.off) return false
    return defaultValue
  } catch {
    return defaultValue // storage blocked
  }
}

function store(key: string, value: boolean, defaultValue: boolean, values: StoredFlagValues) {
  try {
    // Only a change from the default is stored, so a default can change later
    if (value === defaultValue) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value ? values.on : values.off)
  } catch {
    // Storage blocked: the choice lasts until reload
  }
}

/**
 * An on/off display preference remembered on this device (`localStorage`, like the theme), e.g. the
 * AI Assistant's side panel or the planner's "Show classes". Falls back to `defaultValue`.
 */
export function useStoredFlag(key: string, defaultValue: boolean, values: StoredFlagValues = ON_OFF): [boolean, (value: boolean) => void] {
  const [value, setValue] = useState(() => read(key, defaultValue, values))
  const update = (next: boolean) => {
    store(key, next, defaultValue, values)
    setValue(next)
  }
  return [value, update]
}
