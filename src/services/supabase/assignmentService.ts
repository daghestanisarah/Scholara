/**
 * Assignments in Supabase (part 4, D-060). Row-level security keeps them to the student's own, and
 * the D-030 trigger refuses changes to Moodle and graded work whatever the browser sends; the checks
 * here only give the same messages as the mock. A deleted assignment's sessions are unlinked by the
 * database (`on delete set null`, D-056).
 */
import { GRADED_WORK_LOCKED, studentItemProblem } from '@/lib/studentItems'
import type { AssignmentService } from '@/services/assignmentService'
import type { Assignment, ID } from '@/types'
import { isUuid, rowsOrThrow, supabase } from './client'
import { assignmentInputToRow, toAssignment } from './rows'

const isGraded = (assignment: Assignment) => assignment.status === 'graded'

async function requireAssignment(assignmentId: ID): Promise<Assignment> {
  if (isUuid(assignmentId)) {
    const { data, error } = await supabase().from('assignments').select('*').eq('id', assignmentId).maybeSingle()
    if (error) throw error
    if (data) return toAssignment(data)
  }
  throw new Error(`Assignment ${assignmentId} not found`)
}

/** An assignment the student may edit or delete (D-030), or the mock's error saying why not. */
async function requireStudentAssignment(assignmentId: ID): Promise<Assignment> {
  const assignment = await requireAssignment(assignmentId)
  const problem = studentItemProblem(assignment, 'Assignment', isGraded)
  if (problem) throw problem
  return assignment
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
    const row = rowsOrThrow(await supabase().from('assignments').insert(assignmentInputToRow(input)).select('*').single())
    return toAssignment(row)
  },

  async updateAssignment(assignmentId, changes) {
    await requireStudentAssignment(assignmentId)
    const row = rowsOrThrow(
      await supabase().from('assignments').update(assignmentInputToRow(changes)).eq('id', assignmentId).select('*').single(),
    )
    return toAssignment(row)
  },

  async deleteAssignment(assignmentId) {
    await requireStudentAssignment(assignmentId)
    rowsOrThrow(await supabase().from('assignments').delete().eq('id', assignmentId).select('id').single())
  },

  async updateAssignmentStatus(assignmentId, status) {
    const assignment = await requireAssignment(assignmentId)
    if (isGraded(assignment)) throw new Error(GRADED_WORK_LOCKED)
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
