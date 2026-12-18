import type { ID, Weekday, WeekStart } from './common'

export type StudyTimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night'

export interface StudyPreferences {
  /** Target hours of self-study per day, used by the schedule generator. */
  dailyStudyHours: number
  preferredStudyTimes: StudyTimeOfDay[]
  /** Longest focused block the student wants, in minutes. */
  maxSessionMinutes: number
  /** Days the student wants to study (at least one). */
  studyDays: Weekday[]
  /** First day of the student's week (D-069): "this week", weekly targets, pace and teaching weeks start on it. */
  weekStart: WeekStart
}

/**
 * How the student's university counts credits (D-069). Only labels, limits and the suggested weekly
 * target follow it; switching never converts the numbers already entered.
 */
export type CreditSystem = 'credit_hours' | 'ects' | 'none'

/** Year of study: 1–6, or a postgraduate student. */
export type AcademicYear = 1 | 2 | 3 | 4 | 5 | 6 | 'postgraduate'

export interface Student {
  id: ID
  firstName: string
  lastName: string
  /** Name to greet the student with. Absent = use `firstName`. */
  preferredName?: string
  email: string
  /** A new email the student asked for, waiting for its confirmation link (supabase mode only). */
  pendingEmail?: string
  studentNumber: string
  university: string
  faculty: string
  major: string
  /** Absent = not set (optional in Settings → Profile). */
  academicYear?: AcademicYear
  /** Display label, e.g. "Fall 2026". */
  semester: string
  /**
   * IANA time zone ("Asia/Amman", "Europe/Berlin", D-068). "Today", "this week", deadlines and teaching
   * weeks are worked out in it, not in the device's zone.
   */
  timeZone: string
  /** D-069; `none` hides credits. */
  creditSystem: CreditSystem
  /** Current teaching week of the semester (1-based). */
  currentWeek: number
  avatarUrl?: string
  enrolledCourseIds: ID[]
  preferences: StudyPreferences
  /** Steps of the Overview's "Set up your semester" checklist the data can't show (D-046). Absent = none. */
  setup?: SemesterSetup
}

/** The checklist's own progress; its other steps follow from the data (calendar, material estimates). */
export interface SemesterSetup {
  /** Set when the student saves the study preferences or chooses "Looks good". */
  preferencesChecked?: boolean
  /** Set when the student accepts a "Plan for me" suggestion. */
  planAccepted?: boolean
  /** The student chose "Hide". */
  checklistHidden?: boolean
}
