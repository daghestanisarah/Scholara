import { mockCourses } from '@/data/mock/courses'
import type { Course, ID } from '@/types'
import { mockResponse } from './mockApi'

export function getCourses(): Promise<Course[]> {
  return mockResponse(mockCourses)
}

export function getCourseById(courseId: ID): Promise<Course | undefined> {
  return mockResponse(mockCourses.find((course) => course.id === courseId))
}
