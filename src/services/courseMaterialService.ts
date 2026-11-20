import { mockCourseMaterials } from '@/data/mock/courseMaterials'
import type { CourseMaterial, ID } from '@/types'
import { mockResponse } from './mockApi'

export function getCourseMaterials(): Promise<CourseMaterial[]> {
  return mockResponse(mockCourseMaterials)
}

export function getMaterialsByCourse(courseId: ID): Promise<CourseMaterial[]> {
  return mockResponse(mockCourseMaterials.filter((material) => material.courseId === courseId))
}
