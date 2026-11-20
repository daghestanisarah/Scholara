import { mockStudent } from '@/data/mock/student'
import type { Student } from '@/types'
import { mockResponse } from './mockApi'

/** The signed-in student (mock: always the same fictional profile). */
export function getCurrentStudent(): Promise<Student> {
  return mockResponse(mockStudent)
}
