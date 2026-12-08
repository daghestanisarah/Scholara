import { useEffect, useSyncExternalStore } from 'react'
import { getCurrentStudent } from '@/services/studentService'
import type { Student } from '@/types'

/**
 * One shared copy of the signed-in student, so the top bar, profile menu and pages show the same
 * profile. It is loaded once through the service; after Settings saves, it calls
 * `setCurrentStudent(saved)` and every user of the hook updates without a reload.
 */
let current: Student | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Publishes a saved student (e.g. after updating the profile) to every `useCurrentStudent()`. */
export function setCurrentStudent(student: Student) {
  current = student
  listeners.forEach((listener) => listener())
}

function load() {
  loading ??= getCurrentStudent()
    .then((student) => {
      if (!current) setCurrentStudent(student)
    })
    .catch(() => {
      loading = null // allow another try on the next mount
    })
  return loading
}

/** The signed-in (mock) student. Returns null while loading. */
export function useCurrentStudent(): Student | null {
  const student = useSyncExternalStore(subscribe, () => current)
  useEffect(() => {
    if (!current) void load()
  }, [])
  return student
}
