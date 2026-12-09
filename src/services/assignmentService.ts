import { mockAssignments } from '@/data/mock/assignments'
import type { Assignment, AssignmentType, Complexity, ID, ISODateString, StudentTaskStatus } from '@/types'
import { courseIdSlug, findStudentItem, mockResponse, nextMockId } from './mockApi'
import { unlinkSessionsFrom } from './studySessionService'

export function getAssignments(): Promise<Assignment[]> {
  return mockResponse(mockAssignments)
}

export function getAssignmentsByCourse(courseId: ID): Promise<Assignment[]> {
  return mockResponse(mockAssignments.filter((assignment) => assignment.courseId === courseId))
}

/** What the student fills in when adding or editing an assignment themselves. */
export interface NewAssignmentInput {
  courseId: ID
  title: string
  description: string
  type: AssignmentType
  dueDate: ISODateString
  complexity: Complexity
  /** Hours; absent or 0 = not set. */
  estimatedHours?: number
  /** % of the course grade; absent or 0 = not set. */
  weight?: number
}

/** The details an edit can change (everything the form asks for; the status has its own service). */
export type AssignmentChanges = NewAssignmentInput

const isGraded = (assignment: Assignment) => assignment.status === 'graded'

/**
 * Adds an assignment the student created (e.g. one announced in class), marked `source: 'student'`.
 * Fields the form doesn't ask for get neutral values: priority follows complexity, `maxGrade` is 100,
 * and an empty estimate or weight is stored as 0 ("not set").
 * Mock: changes the in-memory data, so it lasts until the page is reloaded. Later: a POST request.
 */
export function createAssignment(input: NewAssignmentInput): Promise<Assignment> {
  const assignment: Assignment = {
    id: nextMockId(
      `asg-${courseIdSlug(input.courseId)}`,
      mockAssignments.map((item) => item.id),
    ),
    source: 'student',
    ...input,
    assignedDate: new Date().toISOString(),
    status: 'not_started',
    priority: input.complexity,
    estimatedHours: input.estimatedHours ?? 0,
    weight: input.weight ?? 0,
    maxGrade: 100,
  }
  mockAssignments.push(assignment)
  return mockResponse(assignment)
}

/**
 * Changes the details of an assignment the student added (D-030). Moodle and graded
 * assignments are refused. Priority keeps following complexity.
 * Mock: changes the in-memory data. Later: a PATCH request.
 */
export function updateAssignment(assignmentId: ID, changes: AssignmentChanges): Promise<Assignment> {
  const assignment = findStudentItem(mockAssignments, assignmentId, 'Assignment', isGraded)
  if (assignment instanceof Error) return Promise.reject(assignment)
  Object.assign(assignment, changes, {
    priority: changes.complexity,
    estimatedHours: changes.estimatedHours ?? 0,
    weight: changes.weight ?? 0,
  })
  return mockResponse(assignment)
}

/**
 * Deletes an assignment the student added (D-030). Its study sessions stay, unlinked.
 * Moodle and graded assignments are refused. Mock: in memory. Later: a DELETE request.
 */
export function deleteAssignment(assignmentId: ID): Promise<void> {
  const assignment = findStudentItem(mockAssignments, assignmentId, 'Assignment', isGraded)
  if (assignment instanceof Error) return Promise.reject(assignment)
  mockAssignments.splice(mockAssignments.indexOf(assignment), 1)
  unlinkSessionsFrom({ type: 'assignment', id: assignmentId })
  return mockResponse(undefined)
}

/**
 * The student changes an assignment's status. "submitted" records the submission
 * time; moving back to an open status clears it. Graded work can't be changed.
 * Works for Moodle items too (the status is the student's own).
 * Mock: changes the in-memory data. Later: a PATCH request to the backend.
 */
export function updateAssignmentStatus(assignmentId: ID, status: StudentTaskStatus): Promise<Assignment> {
  const assignment = mockAssignments.find((item) => item.id === assignmentId)
  if (!assignment) return Promise.reject(new Error(`Assignment ${assignmentId} not found`))
  if (assignment.status === 'graded') return Promise.reject(new Error('Graded work cannot be changed'))
  assignment.status = status
  if (status === 'submitted') assignment.submittedAt = new Date().toISOString()
  else delete assignment.submittedAt
  return mockResponse(assignment)
}
