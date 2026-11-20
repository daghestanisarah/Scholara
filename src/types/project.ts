import type { Complexity, ID, ISODateString, Priority, TaskStatus } from './common'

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
  title: string
  description: string
  startDate: ISODateString
  dueDate: ISODateString
  status: TaskStatus
  complexity: Complexity
  priority: Priority
  /** Percentage of the final course grade. */
  weight: number
  /** Teammates' display names (fictional). Empty array = individual project. */
  teamMembers: string[]
  milestones: ProjectMilestone[]
  maxGrade: number
  grade?: number
}
