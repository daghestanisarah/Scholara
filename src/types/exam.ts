import type { ID, ISODateString } from './common'

export type ExamType = 'quiz' | 'midterm' | 'final'

/**
 * Whether an exam is upcoming or finished is derived from `date`.
 * A finished exam may have a `grade`, entered by the student.
 */
export interface Exam {
  id: ID
  courseId: ID
  title: string
  type: ExamType
  /** Start date-time of the exam. */
  date: ISODateString
  durationMinutes: number
  location: string
  /** Percentage of the final course grade. */
  weight: number
  /** Topics covered, used for exam-prep sessions and summaries. */
  topics: string[]
  maxGrade: number
  grade?: number
  /** The teaching weeks the exam covers, set by the student. Absent = the default rule (D-044). */
  coverage?: ExamCoverage
}

/**
 * Teaching weeks an exam covers (both included). `toWeek` absent = up to the last week, which also
 * includes materials without a week. Default: a midterm covers weeks 1 to the week before it,
 * a final every week (D-044).
 */
export interface ExamCoverage {
  fromWeek: number
  toWeek?: number
}
