import { useEffect, useSyncExternalStore } from 'react'
import { getAuthState, onAccountChange } from './useAuth'
import { resetTimeZone, setTimeZone } from '@/lib/timeZone'
import { resetWeekStart, setWeekStart } from '@/lib/weekStart'
import { getCurrentStudent } from '@/services/studentService'
import type { Student } from '@/types'

/**
 * One shared copy of the signed-in student, so the top bar, profile menu and pages show the same
 * profile. It is loaded once through the service; after Settings saves, it calls
 * `setCurrentStudent(saved)` and every user of the hook updates without a reload.
 * Cleared when the account signs out or changes (`onAccountChange`), so the next account never
 * sees this one's profile; a load still running for the old account is then ignored.
 */
let current: Student | null = null
let loading: Promise<void> | null = null
/** Bumped on every reset: a load started before it doesn't publish. */
let generation = 0
const listeners = new Set<() => void>()

onAccountChange(() => {
  generation += 1
  current = null
  loading = null
  resetTimeZone() // the next account brings its own (D-068)
  resetWeekStart() // and its own week start (D-069)
  listeners.forEach((listener) => listener())
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Publishes a saved student (e.g. after updating the profile) to every `useCurrentStudent()`. */
export function setCurrentStudent(student: Student) {
  current = student
  setTimeZone(student.timeZone) // every date follows the student's zone (D-068)
  setWeekStart(student.preferences.weekStart) // and their week start (D-069)
  listeners.forEach((listener) => listener())
}

function load() {
  if (getAuthState().status !== 'signed_in') return // nothing to load (e.g. just signed out)
  const started = generation
  loading ??= getCurrentStudent()
    .then((student) => {
      if (!current && started === generation) setCurrentStudent(student)
    })
    .catch(() => {
      if (started === generation) loading = null // allow another try on the next mount
    })
  return loading
}

/**
 * Reads the student again after a save that changes something worked out from other data: the
 * semester calendar's "classes start" date sets the current week (D-062). The shown one stays until then.
 */
export function refreshCurrentStudent() {
  if (!current) return
  const started = generation
  void getCurrentStudent()
    .then((student) => {
      if (started === generation) setCurrentStudent(student)
    })
    .catch(() => {}) // keeps the old week until the next load
}

/** The signed-in student. Returns null while loading. */
export function useCurrentStudent(): Student | null {
  const student = useSyncExternalStore(subscribe, () => current)
  // Also after a reset while still mounted (another account signed in, e.g. in another tab)
  useEffect(() => {
    if (!current) void load()
  }, [student])
  return student
}
