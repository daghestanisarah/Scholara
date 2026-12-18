/** Shared primitive types used across all Scholara entities. */

/** Unique identifier, e.g. "course-cs301". */
export type ID = string

/** ISO 8601 date-time string, e.g. "2026-11-20T09:00:00.000Z" (what an API would send). */
export type ISODateString = string

/** Time of day in 24h "HH:mm" format, e.g. "14:30". */
export type TimeString = string

export type Weekday =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

/** The first day of the student's week (D-069). */
export type WeekStart = Extract<Weekday, 'saturday' | 'sunday' | 'monday'>

/** How urgent an item is for the student. */
export type Priority = 'low' | 'medium' | 'high'

/**
 * How demanding a task is (effort/difficulty).
 * Drives complexity-based reminders: higher complexity → earlier, more frequent reminders.
 */
export type Complexity = 'low' | 'medium' | 'high'

/**
 * Lifecycle of assignments and projects.
 * "Overdue" is NOT stored: it is derived (dueDate in the past and status is
 * not_started / in_progress), so it can never contradict the dates.
 */
export type TaskStatus = 'not_started' | 'in_progress' | 'submitted' | 'graded'

/** The statuses a student picks directly. "graded" follows the grade they enter (D-066). */
export type StudentTaskStatus = Exclude<TaskStatus, 'graded'>

/** A grade the student enters (D-066): 17.5 out of 20. */
export interface GradeInput {
  /** 0 to `maxGrade`, decimals allowed. */
  grade: number
  /** "Out of": more than 0. */
  maxGrade: number
}

/**
 * Points to an assignment, project, exam, course material or custom study task
 * (used by study sessions and notifications).
 */
export type RelatedItem =
  | { type: 'assignment'; id: ID }
  | { type: 'project'; id: ID }
  | { type: 'exam'; id: ID }
  | { type: 'material'; id: ID }
  | { type: 'task'; id: ID }
