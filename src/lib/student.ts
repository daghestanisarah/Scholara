/** Display helpers and save checks for the student's profile. */
import type { AcademicYear, Student, StudyPreferences } from '@/types'
import { isCreditSystem } from './courses'
import { isKnownTimeZone } from './timeZone'
import { isWeekStart } from './weekStart'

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
  if (!isWeekStart(preferences.weekStart)) return new Error('A week starts on Saturday, Sunday or Monday')
  return null
}

/** Why a credit system can't be saved, or null (D-069). */
export function creditSystemProblem(system: string): Error | null {
  return isCreditSystem(system) ? null : new Error('Choose credit hours, ECTS credits or no credits')
}

export const TIME_ZONE_PROBLEM = 'Choose a time zone from the list.'

/**
 * Why a time zone can't be saved, or null. `choices` (when known) are the zones both the browser and
 * the database accept (D-068).
 */
export function timeZoneProblem(zone: string, choices?: readonly string[]): Error | null {
  if (!isKnownTimeZone(zone) || (choices && !choices.includes(zone))) return new Error(TIME_ZONE_PROBLEM)
  return null
}

/** Why a profile photo can't be saved, or null (it must be a WebP, JPEG or PNG data URL). */
export function avatarProblem(dataUrl: string): Error | null {
  return /^data:image\/(webp|jpeg|png);base64,/.test(dataUrl) ? null : new Error('The photo must be a WebP, JPEG or PNG image')
}
