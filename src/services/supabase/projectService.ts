/**
 * Projects and their milestones in Supabase (part 4, D-060). Milestones are read with their project
 * (in their order) and go with it when it is deleted (`on delete cascade`). Row-level security and the
 * table's grade rules (D-066) guard every change; the checks here only give the mock's messages.
 */
import { GRADED_STATUS_FOLLOWS_GRADE, gradeProblem } from '@/lib/studentItems'
import type { ProjectService } from '@/services/projectService'
import type { ID, Project } from '@/types'
import { isUuid, rowsOrThrow, supabase } from './client'
import { projectInputToRow, newProjectRow, taskGradeToRow, toProject } from './rows'

const WITH_MILESTONES = '*, project_milestones(*)'

async function requireProject(projectId: ID): Promise<Project> {
  if (isUuid(projectId)) {
    const { data, error } = await supabase().from('projects').select(WITH_MILESTONES).eq('id', projectId).maybeSingle()
    if (error) throw error
    if (data) return toProject(data, data.project_milestones)
  }
  throw new Error(`Project ${projectId} not found`)
}

export const supabaseProjectService: ProjectService = {
  async getProjects() {
    const rows = rowsOrThrow(await supabase().from('projects').select(WITH_MILESTONES).order('created_at').order('id'))
    return rows.map((row) => toProject(row, row.project_milestones))
  },

  async getProjectsByCourse(courseId) {
    if (!isUuid(courseId)) return []
    const rows = rowsOrThrow(
      await supabase().from('projects').select(WITH_MILESTONES).eq('course_id', courseId).order('created_at').order('id'),
    )
    return rows.map((row) => toProject(row, row.project_milestones))
  },

  async createProject(input) {
    const row = rowsOrThrow(await supabase().from('projects').insert(newProjectRow(input)).select(WITH_MILESTONES).single())
    return toProject(row, row.project_milestones)
  },

  async updateProject(projectId, changes) {
    const problem = gradeProblem(changes.grade)
    if (problem) throw problem
    const project = await requireProject(projectId)
    const row = rowsOrThrow(
      await supabase().from('projects').update({ ...projectInputToRow(changes), ...taskGradeToRow(changes.grade, project.status) }).eq('id', projectId).select(WITH_MILESTONES).single(),
    )
    return toProject(row, row.project_milestones)
  },

  async deleteProject(projectId) {
    await requireProject(projectId)
    rowsOrThrow(await supabase().from('projects').delete().eq('id', projectId).select('id').single())
  },

  async updateProjectStatus(projectId, status) {
    const project = await requireProject(projectId)
    if (project.status === 'graded') throw new Error(GRADED_STATUS_FOLLOWS_GRADE)
    const row = rowsOrThrow(
      await supabase().from('projects').update({ status }).eq('id', projectId).select(WITH_MILESTONES).single(),
    )
    return toProject(row, row.project_milestones)
  },
}
