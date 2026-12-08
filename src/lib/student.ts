/** Display helpers for the student's profile. */
import type { AcademicYear, Student } from '@/types'

/** The name to greet the student with: the preferred name when set, otherwise the first name. */
export function displayFirstName(student: Pick<Student, 'firstName' | 'preferredName'>): string {
  return student.preferredName?.trim() || student.firstName
}

/** "Lina Haddad" (or "Lin Haddad" with a preferred name). */
export function displayFullName(student: Pick<Student, 'firstName' | 'preferredName' | 'lastName'>): string {
  return `${displayFirstName(student)} ${student.lastName}`
}

export const ACADEMIC_YEARS: AcademicYear[] = [1, 2, 3, 4, 5, 6, 'postgraduate']

/** "Year 3" or "Postgraduate". */
export function academicYearLabel(year: AcademicYear): string {
  return year === 'postgraduate' ? 'Postgraduate' : `Year ${year}`
}
