import { mockAssignments } from '@/data/mock/assignments'
import type { Assignment, ID } from '@/types'
import { mockResponse } from './mockApi'

export function getAssignments(): Promise<Assignment[]> {
  return mockResponse(mockAssignments)
}

export function getAssignmentsByCourse(courseId: ID): Promise<Assignment[]> {
  return mockResponse(mockAssignments.filter((assignment) => assignment.courseId === courseId))
}
