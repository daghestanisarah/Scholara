import { mockProjects } from '@/data/mock/projects'
import type { ID, Project } from '@/types'
import { mockResponse } from './mockApi'

export function getProjects(): Promise<Project[]> {
  return mockResponse(mockProjects)
}

export function getProjectsByCourse(courseId: ID): Promise<Project[]> {
  return mockResponse(mockProjects.filter((project) => project.courseId === courseId))
}
