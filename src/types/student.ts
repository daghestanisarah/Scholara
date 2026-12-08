import type { ID, Weekday } from './common'

export type StudyTimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night'

export interface StudyPreferences {
  /** Target hours of self-study per day, used by the schedule generator. */
  dailyStudyHours: number
  preferredStudyTimes: StudyTimeOfDay[]
  /** Longest focused block the student wants, in minutes. */
  maxSessionMinutes: number
  /** Days the student wants to study (at least one). */
  studyDays: Weekday[]
}

/** Year of study: 1–6, or a postgraduate student. */
export type AcademicYear = 1 | 2 | 3 | 4 | 5 | 6 | 'postgraduate'

export interface Student {
  id: ID
  firstName: string
  lastName: string
  /** Name to greet the student with. Absent = use `firstName`. */
  preferredName?: string
  email: string
  studentNumber: string
  university: string
  faculty: string
  major: string
  academicYear: AcademicYear
  /** Display label, e.g. "Fall 2026". */
  semester: string
  /** Current teaching week of the semester (1-based). */
  currentWeek: number
  avatarUrl?: string
  enrolledCourseIds: ID[]
  preferences: StudyPreferences
}
