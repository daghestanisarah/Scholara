/**
 * Assignments in Supabase (part 4, D-060). Row-level security keeps them to the student's own,
 * and the table checks the grade rules whatever the browser sends (D-066); the checks here only give
 * the same messages as the mock. A deleted assignment's sessions are unlinked by the
 * database (`on delete set null`, D-056).
 */
import { GRADED_STATUS_FOLLOWS_GRADE, gradeProblem } from '@/lib/studentItems'
import type { AssignmentService } from '@/services/assignmentService'
import type { Assignment, ID } from '@/types'
import { isUuid, rowsOrThrow, supabase } from './client'
import { assignmentInputToRow, newAssignmentRow, taskGradeToRow, toAssignment } from './rows'

async function requireAssignment(assignmentId: ID): Promise<Assignment> {
  if (isUuid(assignmentId)) {
    const { data, error } = await supabase().from('assignments').select('*').eq('id', assignmentId).maybeSingle()
    if (error) throw error
    if (data) return toAssignment(data)
  }
  throw new Error(`Assignment ${assignmentId} not found`)
}

export const supabaseAssignmentService: AssignmentService = {
  async getAssignments() {
    const rows = rowsOrThrow(await supabase().from('assignments').select('*').order('created_at').order('id'))
    return rows.map(toAssignment)
  },

  async getAssignmentsByCourse(courseId) {
    if (!isUuid(courseId)) return []
    const rows = rowsOrThrow(
      await supabase().from('assignments').select('*').eq('course_id', courseId).order('created_at').order('id'),
    )
    return rows.map(toAssignment)
  },

  async createAssignment(input) {
    const row = rowsOrThrow(await supabase().from('assignments').insert(newAssignmentRow(input)).select('*').single())
    return toAssignment(row)
  },

  async updateAssignment(assignmentId, changes) {
    const problem = gradeProblem(changes.grade)
    if (problem) throw problem
    const assignment = await requireAssignment(assignmentId)
    const row = rowsOrThrow(
      await supabase().from('assignments').update({ ...assignmentInputToRow(changes), ...taskGradeToRow(changes.grade, assignment.status) }).eq('id', assignmentId).select('*').single(),
    )
    return toAssignment(row)
  },

  async deleteAssignment(assignmentId) {
    await requireAssignment(assignmentId)
    rowsOrThrow(await supabase().from('assignments').delete().eq('id', assignmentId).select('id').single())
  },

  async updateAssignmentStatus(assignmentId, status) {
    const assignment = await requireAssignment(assignmentId)
    if (assignment.status === 'graded') throw new Error(GRADED_STATUS_FOLLOWS_GRADE)
    const submittedAt = status === 'submitted' ? new Date().toISOString() : null
    const row = rowsOrThrow(
      await supabase()
        .from('assignments')
        .update({ status, submitted_at: submittedAt })
        .eq('id', assignmentId)
        .select('*')
        .single(),
    )
    return toAssignment(row)
  },
}
