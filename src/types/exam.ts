import type { ID, ISODateString } from './common'

export type ExamType = 'quiz' | 'midterm' | 'final'

/**
 * Whether an exam is upcoming or finished is derived from `date`.
 * A finished exam may have a `grade`.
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
}
