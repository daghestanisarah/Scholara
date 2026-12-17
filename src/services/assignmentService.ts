import { mockAssignments } from '@/data/mock/assignments'
import { GRADED_STATUS_FOLLOWS_GRADE, gradeProblem } from '@/lib/studentItems'
import type { Assignment, AssignmentType, Complexity, GradeInput, ID, ISODateString, StudentTaskStatus } from '@/types'
import { announceWrites } from './dataChanges'
import { IS_SUPABASE } from './dataSource'
import { applyMockGrade, courseIdSlug, findMockItem, mockResponse, nextMockId } from './mockApi'
import { unlinkSessionsFrom } from './studySessionService'
import { supabaseAssignmentService } from './supabase/assignmentService'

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

/** What an edit can change: everything the form asks for, and the grade. The status has its own service. */
export type AssignmentChanges = NewAssignmentInput & {
  /** A grade makes it "graded"; null clears the grade ("graded" → "submitted"); absent = leave it (D-066). */
  grade?: GradeInput | null
}

/** The assignment functions; each data source implements all of them (D-053, part 4: D-060). */
export interface AssignmentService {
  getAssignments(): Promise<Assignment[]>
  getAssignmentsByCourse(courseId: ID): Promise<Assignment[]>
  /**
   * Adds an assignment the student created (e.g. one announced in class).
   * Fields the form doesn't ask for get neutral values: priority follows complexity, `maxGrade` is 100,
   * and an empty estimate or weight is stored as 0 ("not set").
   */
  createAssignment(input: NewAssignmentInput): Promise<Assignment>
  /** Changes the details and the grade, also of graded work (D-066). */
  updateAssignment(assignmentId: ID, changes: AssignmentChanges): Promise<Assignment>
  /** Deletes an assignment. Its study sessions stay, unlinked. */
  deleteAssignment(assignmentId: ID): Promise<void>
  /**
   * The student changes an assignment's status. "submitted" records the submission time; moving
   * back to an open status clears it. The status of graded work follows its grade, so it is refused.
   */
  updateAssignmentStatus(assignmentId: ID, status: StudentTaskStatus): Promise<Assignment>
}

/** Mock: changes the in-memory data, so writes last until the page is reloaded. */
const mockAssignmentService: AssignmentService = {
  getAssignments() {
    return mockResponse(mockAssignments)
  },

  getAssignmentsByCourse(courseId) {
    return mockResponse(mockAssignments.filter((assignment) => assignment.courseId === courseId))
  },

  createAssignment(input) {
    const assignment: Assignment = {
      id: nextMockId(
        `asg-${courseIdSlug(input.courseId)}`,
        mockAssignments.map((item) => item.id),
      ),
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
  },

  updateAssignment(assignmentId, changes) {
    const assignment = findMockItem(mockAssignments, assignmentId, 'Assignment')
    if (assignment instanceof Error) return Promise.reject(assignment)
    const { grade, ...details } = changes
    const problem = gradeProblem(grade)
    if (problem) return Promise.reject(problem)
    Object.assign(assignment, details, {
      priority: changes.complexity,
      estimatedHours: changes.estimatedHours ?? 0,
      weight: changes.weight ?? 0,
    })
    applyMockGrade(assignment, grade)
    return mockResponse(assignment)
  },

  deleteAssignment(assignmentId) {
    const assignment = findMockItem(mockAssignments, assignmentId, 'Assignment')
    if (assignment instanceof Error) return Promise.reject(assignment)
    mockAssignments.splice(mockAssignments.indexOf(assignment), 1)
    unlinkSessionsFrom({ type: 'assignment', id: assignmentId })
    return mockResponse(undefined)
  },

  updateAssignmentStatus(assignmentId, status) {
    const assignment = findMockItem(mockAssignments, assignmentId, 'Assignment')
    if (assignment instanceof Error) return Promise.reject(assignment)
    if (assignment.status === 'graded') return Promise.reject(new Error(GRADED_STATUS_FOLLOWS_GRADE))
    assignment.status = status
    if (status === 'submitted') assignment.submittedAt = new Date().toISOString()
    else delete assignment.submittedAt
    return mockResponse(assignment)
  },
}

export const {
  getAssignments,
  getAssignmentsByCourse,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  updateAssignmentStatus,
}: AssignmentService = announceWrites(IS_SUPABASE ? supabaseAssignmentService : mockAssignmentService, [
  'createAssignment',
  'updateAssignment',
  'deleteAssignment',
  'updateAssignmentStatus',
])
