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
  /** Student's / planner's estimate of the work required, in hours. 0 = not set. */
  estimatedHours: number
  /** Percentage of the final course grade, e.g. 5 = 5%. 0 = not set. */
  weight: number
  maxGrade: number
  /** Entered by the student. Present exactly when status is "graded" (D-066). */
  grade?: number
  /** When the student marked it completed. Absent if a grade was entered without doing that first. */
  submittedAt?: ISODateString
}
