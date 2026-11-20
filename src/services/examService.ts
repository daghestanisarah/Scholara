import { mockExams } from '@/data/mock/exams'
import type { Exam, ID } from '@/types'
import { mockResponse } from './mockApi'

export function getExams(): Promise<Exam[]> {
  return mockResponse(mockExams)
}

export function getExamsByCourse(courseId: ID): Promise<Exam[]> {
  return mockResponse(mockExams.filter((exam) => exam.courseId === courseId))
}
