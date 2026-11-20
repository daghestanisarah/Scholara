import type { Complexity, ID, ISODateString, Priority, TaskStatus } from './common'

export type AssignmentType = 'homework' | 'problem_set' | 'lab' | 'report' | 'quiz'

export interface Assignment {
  id: ID
  courseId: ID
  title: string
  description: string
  type: AssignmentType
  assignedDate: ISODateString
  dueDate: ISODateString
  status: TaskStatus
  complexity: Complexity
  priority: Priority
  /** Student's / planner's estimate of the work required. */
  estimatedHours: number
  /** Percentage of the final course grade, e.g. 5 = 5%. */
  weight: number
  maxGrade: number
  /** Present only when status is "graded". */
  grade?: number
  /** Present when status is "submitted" or "graded". */
  submittedAt?: ISODateString
}
