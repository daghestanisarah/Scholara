/** Display helpers and save checks for the student's profile. */
import type { AcademicYear, Student, StudyPreferences } from '@/types'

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

/** Why study preferences can't be saved, or null (checked by both data sources' student service). */
export function studyPreferencesProblem(preferences: StudyPreferences): Error | null {
  if (preferences.preferredStudyTimes.length === 0 || preferences.studyDays.length === 0) {
    return new Error('Choose at least one study time and one study day')
  }
  return null
}

/** Why a profile photo can't be saved, or null (it must be a WebP, JPEG or PNG data URL). */
export function avatarProblem(dataUrl: string): Error | null {
  return /^data:image\/(webp|jpeg|png);base64,/.test(dataUrl) ? null : new Error('The photo must be a WebP, JPEG or PNG image')
}
