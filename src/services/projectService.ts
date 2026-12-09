import { mockProjects } from '@/data/mock/projects'
import type { Complexity, ID, ISODateString, Project, StudentTaskStatus } from '@/types'
import { courseIdSlug, findStudentItem, mockResponse, nextMockId } from './mockApi'
import { unlinkSessionsFrom } from './studySessionService'

export function getProjects(): Promise<Project[]> {
  return mockResponse(mockProjects)
}

export function getProjectsByCourse(courseId: ID): Promise<Project[]> {
  return mockResponse(mockProjects.filter((project) => project.courseId === courseId))
}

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

const isGraded = (project: Project) => project.status === 'graded'

/**
 * Adds a project the student created, marked `source: 'student'`. It starts as an individual
 * project with no milestones; priority follows complexity, `maxGrade` is 100, and an empty
 * estimate or weight is stored as 0 ("not set").
 * Mock: changes the in-memory data, so it lasts until the page is reloaded.
 */
export function createProject(input: NewProjectInput): Promise<Project> {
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
}

/** Changes the details of a project the student added (D-030). Moodle and graded projects are refused. */
export function updateProject(projectId: ID, changes: ProjectChanges): Promise<Project> {
  const project = findStudentItem(mockProjects, projectId, 'Project', isGraded)
  if (project instanceof Error) return Promise.reject(project)
  Object.assign(project, changes, {
    priority: changes.complexity,
    estimatedHours: changes.estimatedHours ?? 0,
    weight: changes.weight ?? 0,
  })
  return mockResponse(project)
}

/** Deletes a project the student added (D-030). Its study sessions stay, unlinked. */
export function deleteProject(projectId: ID): Promise<void> {
  const project = findStudentItem(mockProjects, projectId, 'Project', isGraded)
  if (project instanceof Error) return Promise.reject(project)
  mockProjects.splice(mockProjects.indexOf(project), 1)
  unlinkSessionsFrom({ type: 'project', id: projectId })
  return mockResponse(undefined)
}

/** The student changes a project's status. Graded projects can't be changed. */
export function updateProjectStatus(projectId: ID, status: StudentTaskStatus): Promise<Project> {
  const project = mockProjects.find((item) => item.id === projectId)
  if (!project) return Promise.reject(new Error(`Project ${projectId} not found`))
  if (project.status === 'graded') return Promise.reject(new Error('Graded work cannot be changed'))
  project.status = status
  return mockResponse(project)
}
