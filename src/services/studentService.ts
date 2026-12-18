import { mockStudent } from '@/data/mock/student'
import { avatarProblem, creditSystemProblem, studyPreferencesProblem, timeZoneProblem } from '@/lib/student'
import { browserTimeZones, setTimeZone } from '@/lib/timeZone'
import { setWeekStart } from '@/lib/weekStart'
import type { AcademicYear, CreditSystem, SemesterSetup, Student, StudyPreferences } from '@/types'
import { IS_SUPABASE } from './dataSource'
import { mockResponse } from './mockApi'
import { supabaseStudentService } from './supabase/studentService'

/** Profile details the student enters in Settings. */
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
  /** Undefined = not set. */
  academicYear: AcademicYear | undefined
  semester: string
  /** IANA time zone (D-068), one of `getTimeZoneChoices()`. */
  timeZone: string
  /** D-069; switching never converts the credits already entered. */
  creditSystem: CreditSystem
}

/** The student functions; each data source implements all of them (D-053). */
export interface StudentService {
  /** The signed-in student. Also makes their time zone (D-068) and week start (D-069) the ones every date uses. */
  getCurrentStudent(): Promise<Student>
  /** The time zones a student can choose: those both the browser and the data source know (D-068). */
  getTimeZoneChoices(): Promise<string[]>
  /** Saves only the time zone (the device notice's "Use Berlin", D-068). */
  updateStudentTimeZone(timeZone: string): Promise<Student>
  /**
   * Saves the student's profile. The caller validates; values are trimmed here too.
   * Supabase: a changed email only changes once the student opens the confirmation links
   * (`pendingEmail` until then, D-058).
   */
  updateStudentProfile(patch: StudentProfilePatch): Promise<Student>
  /** Saves the study preferences the schedule uses (and ticks the checklist's preferences step). */
  updateStudyPreferences(preferences: StudyPreferences): Promise<Student>
  /** Records a step of the "Set up your semester" checklist (D-046): "Looks good", an accepted suggestion, or "Hide". */
  updateSemesterSetup(changes: SemesterSetup): Promise<Student>
  /** Saves a profile photo (a small square image as a data URL, made in the browser by `cropToSquareDataUrl`). */
  updateStudentAvatar(dataUrl: string): Promise<Student>
  /** Removes the profile photo (the initials are shown again). */
  removeStudentAvatar(): Promise<Student>
}

/** Mock: one fictional profile, changed in memory until reload. */
const mockStudentService: StudentService = {
  getCurrentStudent() {
    setTimeZone(mockStudent.timeZone)
    setWeekStart(mockStudent.preferences.weekStart)
    return mockResponse(mockStudent)
  },

  getTimeZoneChoices() {
    return mockResponse(browserTimeZones())
  },

  updateStudentTimeZone(timeZone) {
    const problem = timeZoneProblem(timeZone)
    if (problem) return Promise.reject(problem)
    mockStudent.timeZone = timeZone
    return mockResponse(mockStudent)
  },

  updateStudentProfile(patch) {
    const problem = timeZoneProblem(patch.timeZone.trim()) ?? creditSystemProblem(patch.creditSystem)
    if (problem) return Promise.reject(problem)
    const { preferredName, academicYear, creditSystem, ...text } = patch
    mockStudent.creditSystem = creditSystem
    for (const [key, value] of Object.entries(text) as [keyof typeof text, string][]) mockStudent[key] = value.trim()
    if (academicYear === undefined) delete mockStudent.academicYear
    else mockStudent.academicYear = academicYear
    if (preferredName.trim()) mockStudent.preferredName = preferredName.trim()
    else delete mockStudent.preferredName
    return mockResponse(mockStudent)
  },

  updateStudyPreferences(preferences) {
    const problem = studyPreferencesProblem(preferences)
    if (problem) return Promise.reject(problem)
    mockStudent.preferences = structuredClone(preferences)
    mockStudent.setup = { ...mockStudent.setup, preferencesChecked: true }
    return mockResponse(mockStudent)
  },

  updateSemesterSetup(changes) {
    mockStudent.setup = { ...mockStudent.setup, ...changes }
    return mockResponse(mockStudent)
  },

  updateStudentAvatar(dataUrl) {
    const problem = avatarProblem(dataUrl)
    if (problem) return Promise.reject(problem)
    mockStudent.avatarUrl = dataUrl
    return mockResponse(mockStudent)
  },

  removeStudentAvatar() {
    delete mockStudent.avatarUrl
    return mockResponse(mockStudent)
  },
}

export const {
  getCurrentStudent,
  getTimeZoneChoices,
  updateStudentTimeZone,
  updateStudentProfile,
  updateStudyPreferences,
  updateSemesterSetup,
  updateStudentAvatar,
  removeStudentAvatar,
}: StudentService = IS_SUPABASE ? supabaseStudentService : mockStudentService
