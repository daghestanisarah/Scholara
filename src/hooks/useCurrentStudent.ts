import { useEffect, useState } from 'react'
import { getCurrentStudent } from '@/services/studentService'
import type { Student } from '@/types'

/** Loads the signed-in (mock) student. Returns null while loading. */
export function useCurrentStudent(): Student | null {
  const [student, setStudent] = useState<Student | null>(null)

  useEffect(() => {
    let active = true
    getCurrentStudent().then((result) => {
      if (active) setStudent(result)
    })
    return () => {
      active = false
    }
  }, [])

  return student
}
