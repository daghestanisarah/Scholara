/**
 * Projects and their milestones in Supabase (part 4, D-060). Milestones are read with their project
 * (in their order) and go with it when it is deleted (`on delete cascade`). Row-level security and the
 * D-030 triggers (projects and milestones) guard every change; the checks here only give the mock's
 * messages.
 */
import { GRADED_WORK_LOCKED, studentItemProblem } from '@/lib/studentItems'
import type { ProjectService } from '@/services/projectService'
import type { ID, Project } from '@/types'
import { isUuid, rowsOrThrow, supabase } from './client'
import { projectInputToRow, toProject } from './rows'

const WITH_MILESTONES = '*, project_milestones(*)'

const isGraded = (project: Project) => project.status === 'graded'

async function requireProject(projectId: ID): Promise<Project> {
  if (isUuid(projectId)) {
    const { data, error } = await supabase().from('projects').select(WITH_MILESTONES).eq('id', projectId).maybeSingle()
    if (error) throw error
    if (data) return toProject(data, data.project_milestones)
  }
  throw new Error(`Project ${projectId} not found`)
}

async function requireStudentProject(projectId: ID): Promise<Project> {
  const project = await requireProject(projectId)
  const problem = studentItemProblem(project, 'Project', isGraded)
  if (problem) throw problem
  return project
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
    const row = rowsOrThrow(await supabase().from('projects').insert(projectInputToRow(input)).select(WITH_MILESTONES).single())
    return toProject(row, row.project_milestones)
  },

  async updateProject(projectId, changes) {
    await requireStudentProject(projectId)
    const row = rowsOrThrow(
      await supabase().from('projects').update(projectInputToRow(changes)).eq('id', projectId).select(WITH_MILESTONES).single(),
    )
    return toProject(row, row.project_milestones)
  },

  async deleteProject(projectId) {
    await requireStudentProject(projectId)
    rowsOrThrow(await supabase().from('projects').delete().eq('id', projectId).select('id').single())
  },

  async updateProjectStatus(projectId, status) {
    const project = await requireProject(projectId)
    if (isGraded(project)) throw new Error(GRADED_WORK_LOCKED)
    const row = rowsOrThrow(
      await supabase().from('projects').update({ status }).eq('id', projectId).select(WITH_MILESTONES).single(),
    )
    return toProject(row, row.project_milestones)
  },
}
