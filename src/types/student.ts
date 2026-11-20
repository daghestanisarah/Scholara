import type { ID } from './common'

export type StudyTimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night'

export interface StudyPreferences {
  /** Target hours of self-study per day, used by the schedule generator. */
  dailyStudyHours: number
  preferredStudyTimes: StudyTimeOfDay[]
  /** Longest focused block the student wants, in minutes. */
  maxSessionMinutes: number
}

export interface Student {
  id: ID
  firstName: string
  lastName: string
  email: string
  studentNumber: string
  university: string
  faculty: string
  major: string
  /** 1 = first year, 2 = second year, … */
  academicYear: number
  /** Display label, e.g. "Fall 2026". */
  semester: string
  /** Current teaching week of the semester (1-based). */
  currentWeek: number
  avatarUrl?: string
  enrolledCourseIds: ID[]
  preferences: StudyPreferences
}
