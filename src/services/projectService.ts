import { mockProjects } from '@/data/mock/projects'
import { GRADED_STATUS_FOLLOWS_GRADE, gradeProblem } from '@/lib/studentItems'
import type { Complexity, GradeInput, ID, ISODateString, Project, StudentTaskStatus } from '@/types'
import { announceWrites } from './dataChanges'
import { IS_SUPABASE } from './dataSource'
import { applyMockGrade, courseIdSlug, findMockItem, mockResponse, nextMockId } from './mockApi'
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

/** What an edit can change, with the grade. The status has its own service. */
export type ProjectChanges = NewProjectInput & {
  /** A grade makes it "graded"; null clears the grade ("graded" → "submitted"); absent = leave it (D-066). */
  grade?: GradeInput | null
}

/** The project functions; each data source implements all of them (D-053, part 4: D-060). */
export interface ProjectService {
  /** Every project with its milestones (in their order). */
  getProjects(): Promise<Project[]>
  getProjectsByCourse(courseId: ID): Promise<Project[]>
  /**
   * Adds a project the student created. It starts as an individual project with no milestones;
   * priority follows complexity, `maxGrade` is 100, and an empty estimate or weight is stored as 0
   * ("not set").
   */
  createProject(input: NewProjectInput): Promise<Project>
  /** Changes the details and the grade, also of graded work (D-066). Milestones and teammates stay. */
  updateProject(projectId: ID, changes: ProjectChanges): Promise<Project>
  /** Deletes a project, with its milestones. Its study sessions stay, unlinked. */
  deleteProject(projectId: ID): Promise<void>
  /** The student changes a project's status. The status of graded work follows its grade, so it is refused. */
  updateProjectStatus(projectId: ID, status: StudentTaskStatus): Promise<Project>
}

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
    const project = findMockItem(mockProjects, projectId, 'Project')
    if (project instanceof Error) return Promise.reject(project)
    const { grade, ...details } = changes
    const problem = gradeProblem(grade)
    if (problem) return Promise.reject(problem)
    Object.assign(project, details, {
      priority: changes.complexity,
      estimatedHours: changes.estimatedHours ?? 0,
      weight: changes.weight ?? 0,
    })
    applyMockGrade(project, grade)
    return mockResponse(project)
  },

  deleteProject(projectId) {
    const project = findMockItem(mockProjects, projectId, 'Project')
    if (project instanceof Error) return Promise.reject(project)
    mockProjects.splice(mockProjects.indexOf(project), 1)
    unlinkSessionsFrom({ type: 'project', id: projectId })
    return mockResponse(undefined)
  },

  updateProjectStatus(projectId, status) {
    const project = findMockItem(mockProjects, projectId, 'Project')
    if (project instanceof Error) return Promise.reject(project)
    if (project.status === 'graded') return Promise.reject(new Error(GRADED_STATUS_FOLLOWS_GRADE))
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
