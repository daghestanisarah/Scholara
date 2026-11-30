import { mockProjects } from '@/data/mock/projects'
import type { Complexity, ID, ISODateString, Project, StudentTaskStatus } from '@/types'
import { courseIdSlug, mockResponse, nextMockId } from './mockApi'

export function getProjects(): Promise<Project[]> {
  return mockResponse(mockProjects)
}

export function getProjectsByCourse(courseId: ID): Promise<Project[]> {
  return mockResponse(mockProjects.filter((project) => project.courseId === courseId))
}

/** What the student fills in when adding a project themselves. */
export interface NewProjectInput {
  courseId: ID
  title: string
  description: string
  dueDate: ISODateString
  complexity: Complexity
}

/**
 * Adds a project the student created. It starts as an individual project with
 * no milestones; priority follows complexity and `weight` 0 means "not set yet".
 * Mock: changes the in-memory data, so it lasts until the page is reloaded.
 */
export function createProject(input: NewProjectInput): Promise<Project> {
  const project: Project = {
    id: nextMockId(
      `proj-${courseIdSlug(input.courseId)}`,
      mockProjects.map((item) => item.id),
    ),
    ...input,
    startDate: new Date().toISOString(),
    status: 'not_started',
    priority: input.complexity,
    weight: 0,
    teamMembers: [],
    milestones: [],
    maxGrade: 100,
  }
  mockProjects.push(project)
  return mockResponse(project)
}

/** The student changes a project's status. Graded projects can't be changed. */
export function updateProjectStatus(projectId: ID, status: StudentTaskStatus): Promise<Project> {
  const project = mockProjects.find((item) => item.id === projectId)
  if (!project) return Promise.reject(new Error(`Project ${projectId} not found`))
  if (project.status === 'graded') return Promise.reject(new Error('Graded work cannot be changed'))
  project.status = status
  return mockResponse(project)
}
