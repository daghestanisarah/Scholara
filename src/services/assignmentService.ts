import { mockAssignments } from '@/data/mock/assignments'
import type { Assignment, AssignmentType, Complexity, ID, ISODateString, StudentTaskStatus } from '@/types'
import { courseIdSlug, mockResponse, nextMockId } from './mockApi'

export function getAssignments(): Promise<Assignment[]> {
  return mockResponse(mockAssignments)
}

export function getAssignmentsByCourse(courseId: ID): Promise<Assignment[]> {
  return mockResponse(mockAssignments.filter((assignment) => assignment.courseId === courseId))
}

/** What the student fills in when adding an assignment themselves. */
export interface NewAssignmentInput {
  courseId: ID
  title: string
  description: string
  type: AssignmentType
  dueDate: ISODateString
  complexity: Complexity
}

/**
 * Adds an assignment the student created (e.g. one announced in class).
 * Fields the form doesn't ask for get neutral values: priority follows complexity,
 * and `weight` / `estimatedHours` are 0, meaning "not set yet".
 * Mock: changes the in-memory data, so it lasts until the page is reloaded.
 * Later: a POST request to the backend.
 */
export function createAssignment(input: NewAssignmentInput): Promise<Assignment> {
  const assignment: Assignment = {
    id: nextMockId(
      `asg-${courseIdSlug(input.courseId)}`,
      mockAssignments.map((item) => item.id),
    ),
    ...input,
    assignedDate: new Date().toISOString(),
    status: 'not_started',
    priority: input.complexity,
    estimatedHours: 0,
    weight: 0,
    maxGrade: 100,
  }
  mockAssignments.push(assignment)
  return mockResponse(assignment)
}

/**
 * The student changes an assignment's status. "submitted" records the submission
 * time; moving back to an open status clears it. Graded work can't be changed.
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
