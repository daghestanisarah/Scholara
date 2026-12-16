import { mockAssignments } from '@/data/mock/assignments'
import { GRADED_WORK_LOCKED } from '@/lib/studentItems'
import type { Assignment, AssignmentType, Complexity, ID, ISODateString, StudentTaskStatus } from '@/types'
import { announceWrites } from './dataChanges'
import { IS_SUPABASE } from './dataSource'
import { courseIdSlug, findStudentItem, mockResponse, nextMockId } from './mockApi'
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

/** The details an edit can change (everything the form asks for; the status has its own service). */
export type AssignmentChanges = NewAssignmentInput

/** The assignment functions; each data source implements all of them (D-053, part 4: D-060). */
export interface AssignmentService {
  getAssignments(): Promise<Assignment[]>
  getAssignmentsByCourse(courseId: ID): Promise<Assignment[]>
  /**
   * Adds an assignment the student created (e.g. one announced in class), marked `source: 'student'`.
   * Fields the form doesn't ask for get neutral values: priority follows complexity, `maxGrade` is 100,
   * and an empty estimate or weight is stored as 0 ("not set").
   */
  createAssignment(input: NewAssignmentInput): Promise<Assignment>
  /** Changes the details of an assignment the student added (D-030); Moodle and graded ones are refused. */
  updateAssignment(assignmentId: ID, changes: AssignmentChanges): Promise<Assignment>
  /** Deletes an assignment the student added (D-030). Its study sessions stay, unlinked. */
  deleteAssignment(assignmentId: ID): Promise<void>
  /**
   * The student changes an assignment's status. "submitted" records the submission time; moving
   * back to an open status clears it. Graded work can't be changed. Works for Moodle items too
   * (the status is the student's own).
   */
  updateAssignmentStatus(assignmentId: ID, status: StudentTaskStatus): Promise<Assignment>
}

const isGraded = (assignment: Assignment) => assignment.status === 'graded'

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
  },

  updateAssignment(assignmentId, changes) {
    const assignment = findStudentItem(mockAssignments, assignmentId, 'Assignment', isGraded)
    if (assignment instanceof Error) return Promise.reject(assignment)
    Object.assign(assignment, changes, {
      priority: changes.complexity,
      estimatedHours: changes.estimatedHours ?? 0,
      weight: changes.weight ?? 0,
    })
    return mockResponse(assignment)
  },

  deleteAssignment(assignmentId) {
    const assignment = findStudentItem(mockAssignments, assignmentId, 'Assignment', isGraded)
    if (assignment instanceof Error) return Promise.reject(assignment)
    mockAssignments.splice(mockAssignments.indexOf(assignment), 1)
    unlinkSessionsFrom({ type: 'assignment', id: assignmentId })
    return mockResponse(undefined)
  },

  updateAssignmentStatus(assignmentId, status) {
    const assignment = mockAssignments.find((item) => item.id === assignmentId)
    if (!assignment) return Promise.reject(new Error(`Assignment ${assignmentId} not found`))
    if (assignment.status === 'graded') return Promise.reject(new Error(GRADED_WORK_LOCKED))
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
