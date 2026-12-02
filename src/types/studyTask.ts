import type { ID, ISODateString, Priority } from './common'

/**
 * A custom study task the student adds themselves in the Study Planner
 * (something to study that isn't a course material, assignment, project or exam).
 * Study sessions point to it with `relatedTo: { type: 'task', id }`.
 */
export interface StudyTask {
  id: ID
  courseId: ID
  title: string
  /** How long the student expects to need. Absent = not set. */
  estimatedMinutes?: number
  /** Absent = not set. */
  priority?: Priority
  createdAt: ISODateString
}
