import { mockStudent } from '@/data/mock/student'
import type { AcademicYear, SemesterSetup, Student, StudyPreferences } from '@/types'
import { mockResponse } from './mockApi'

/** The signed-in student (mock: always the same fictional profile). */
export function getCurrentStudent(): Promise<Student> {
  return mockResponse(mockStudent)
}

/** Profile details the student enters in Settings (Moodle may fill them in later). */
export interface StudentProfilePatch {
  firstName: string
  lastName: string
  /** Empty = no preferred name (the greeting uses the first name). */
  preferredName: string
  email: string
  studentNumber: string
  university: string
  faculty: string
  major: string
  academicYear: AcademicYear
  semester: string
}

/**
 * Saves the student's profile. The caller validates; values are trimmed here too.
 * Mock: changes the in-memory student, so it lasts until reload. Later: a PATCH request.
 */
export function updateStudentProfile(patch: StudentProfilePatch): Promise<Student> {
  const { preferredName, academicYear, ...text } = patch
  for (const [key, value] of Object.entries(text) as [keyof typeof text, string][]) mockStudent[key] = value.trim()
  mockStudent.academicYear = academicYear
  if (preferredName.trim()) mockStudent.preferredName = preferredName.trim()
  else delete mockStudent.preferredName
  return mockResponse(mockStudent)
}

/** Saves the study preferences the schedule uses. Mock: in memory. Later: a PUT request. */
export function updateStudyPreferences(preferences: StudyPreferences): Promise<Student> {
  if (preferences.preferredStudyTimes.length === 0 || preferences.studyDays.length === 0) {
    return Promise.reject(new Error('Choose at least one study time and one study day'))
  }
  mockStudent.preferences = structuredClone(preferences)
  mockStudent.setup = { ...mockStudent.setup, preferencesChecked: true }
  return mockResponse(mockStudent)
}

/**
 * Records a step of the "Set up your semester" checklist (D-046): "Looks good", an accepted
 * suggestion, or "Hide". Mock: in memory. Later: a PATCH request.
 */
export function updateSemesterSetup(changes: SemesterSetup): Promise<Student> {
  mockStudent.setup = { ...mockStudent.setup, ...changes }
  return mockResponse(mockStudent)
}

/**
 * Saves a profile photo (a small square image as a data URL, made in the browser by
 * `cropToSquareDataUrl`). Mock: in memory until reload. Later: an upload to the backend.
 */
export function updateStudentAvatar(dataUrl: string): Promise<Student> {
  if (!/^data:image\/(webp|jpeg|png);base64,/.test(dataUrl)) {
    return Promise.reject(new Error('The photo must be a WebP, JPEG or PNG image'))
  }
  mockStudent.avatarUrl = dataUrl
  return mockResponse(mockStudent)
}

/** Removes the profile photo (the initials are shown again). Mock: in memory. */
export function removeStudentAvatar(): Promise<Student> {
  delete mockStudent.avatarUrl
  return mockResponse(mockStudent)
}
