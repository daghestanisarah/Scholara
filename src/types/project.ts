import type { ItemSource, Complexity, ID, ISODateString, Priority, TaskStatus } from './common'

export interface ProjectMilestone {
  id: ID
  title: string
  dueDate: ISODateString
  completed: boolean
}

/**
 * A long-running course project with milestones.
 * Overall progress is derived from completed milestones and is not stored.
 */
export interface Project {
  id: ID
  courseId: ID
  /** Moodle item or added by the student (D-030). */
  source: ItemSource
  title: string
  description: string
  startDate: ISODateString
  dueDate: ISODateString
  status: TaskStatus
  complexity: Complexity
  priority: Priority
  /** Percentage of the final course grade. 0 = not set. */
  weight: number
  /** Student's estimate of the work required, in hours. 0 = not set. */
  estimatedHours: number
  /** Teammates' display names (fictional). Empty array = individual project. */
  teamMembers: string[]
  milestones: ProjectMilestone[]
  maxGrade: number
  grade?: number
}
