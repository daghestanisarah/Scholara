import { mockProjects } from '@/data/mock/projects'
import { GRADED_WORK_LOCKED } from '@/lib/studentItems'
import type { Complexity, ID, ISODateString, Project, StudentTaskStatus } from '@/types'
import { announceWrites } from './dataChanges'
import { IS_SUPABASE } from './dataSource'
import { courseIdSlug, findStudentItem, mockResponse, nextMockId } from './mockApi'
import { unlinkSessionsFrom } from './studySessionService'
import { supabaseProjectService } from './supabase/projectService'

/** What the student fills in when adding or editing a project themselves. */
export interface NewProjectInput {
  courseId: ID
  title: string
  description: string
  dueDate: ISODateString
  complexity: Complexity
  /** Hours; absent or 0 = not set. */
  estimatedHours?: number
  /** % of the course grade; absent or 0 = not set. */
  weight?: number
}

/** The details an edit can change (the status has its own service). */
export type ProjectChanges = NewProjectInput

/** The project functions; each data source implements all of them (D-053, part 4: D-060). */
export interface ProjectService {
  /** Every project with its milestones (in their order). */
  getProjects(): Promise<Project[]>
  getProjectsByCourse(courseId: ID): Promise<Project[]>
  /**
   * Adds a project the student created, marked `source: 'student'`. It starts as an individual
   * project with no milestones; priority follows complexity, `maxGrade` is 100, and an empty
   * estimate or weight is stored as 0 ("not set").
   */
  createProject(input: NewProjectInput): Promise<Project>
  /** Changes the details of a project the student added (D-030). Moodle and graded projects are refused. */
  updateProject(projectId: ID, changes: ProjectChanges): Promise<Project>
  /** Deletes a project the student added (D-030), with its milestones. Its study sessions stay, unlinked. */
  deleteProject(projectId: ID): Promise<void>
  /** The student changes a project's status. Graded projects can't be changed. */
  updateProjectStatus(projectId: ID, status: StudentTaskStatus): Promise<Project>
}

const isGraded = (project: Project) => project.status === 'graded'

/** Mock: changes the in-memory data, so writes last until the page is reloaded. */
const mockProjectService: ProjectService = {
  getProjects() {
    return mockResponse(mockProjects)
  },

  getProjectsByCourse(courseId) {
    return mockResponse(mockProjects.filter((project) => project.courseId === courseId))
  },

  createProject(input) {
    const project: Project = {
      id: nextMockId(
        `proj-${courseIdSlug(input.courseId)}`,
        mockProjects.map((item) => item.id),
      ),
      source: 'student',
      ...input,
      startDate: new Date().toISOString(),
      status: 'not_started',
      priority: input.complexity,
      estimatedHours: input.estimatedHours ?? 0,
      weight: input.weight ?? 0,
      teamMembers: [],
      milestones: [],
      maxGrade: 100,
    }
    mockProjects.push(project)
    return mockResponse(project)
  },

  updateProject(projectId, changes) {
    const project = findStudentItem(mockProjects, projectId, 'Project', isGraded)
    if (project instanceof Error) return Promise.reject(project)
    Object.assign(project, changes, {
      priority: changes.complexity,
      estimatedHours: changes.estimatedHours ?? 0,
      weight: changes.weight ?? 0,
    })
    return mockResponse(project)
  },

  deleteProject(projectId) {
    const project = findStudentItem(mockProjects, projectId, 'Project', isGraded)
    if (project instanceof Error) return Promise.reject(project)
    mockProjects.splice(mockProjects.indexOf(project), 1)
    unlinkSessionsFrom({ type: 'project', id: projectId })
    return mockResponse(undefined)
  },

  updateProjectStatus(projectId, status) {
    const project = mockProjects.find((item) => item.id === projectId)
    if (!project) return Promise.reject(new Error(`Project ${projectId} not found`))
    if (project.status === 'graded') return Promise.reject(new Error(GRADED_WORK_LOCKED))
    project.status = status
    return mockResponse(project)
  },
}

export const { getProjects, getProjectsByCourse, createProject, updateProject, deleteProject, updateProjectStatus }: ProjectService =
  announceWrites(IS_SUPABASE ? supabaseProjectService : mockProjectService, [
    'createProject',
    'updateProject',
    'deleteProject',
    'updateProjectStatus',
  ])
