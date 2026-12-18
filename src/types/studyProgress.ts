import type { ID, ISODateString } from './common'

export interface WeeklyStudyHours {
  /** First day of that week (Monday for the history saved so far; not rewritten when the week start changes, D-069). */
  weekStart: ISODateString
  hours: number
}

/**
 * Per-course study progress.
 * Hours for the CURRENT week are not stored: they are derived from completed
 * study sessions, so they always match the schedule.
 */
export interface StudyProgress {
  courseId: ID
  /** The weekly study target (D-064), set with the course (Add/Edit course). 0 = none. */
  weeklyGoalHours: number
  /** Self-study hours before the current week. */
  totalHoursStudied: number
  topicsCompleted: number
  totalTopics: number
  /** Current course grade as a percentage (0–100), as reported by the course. */
  currentGrade: number
  /** Absent = not studied yet (a new course's record). */
  lastStudiedAt?: ISODateString
  /** Previous weeks, oldest first (for trend charts). */
  weeklyHistory: WeeklyStudyHours[]
}
