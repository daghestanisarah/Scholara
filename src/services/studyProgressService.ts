import { mockStudyProgress } from '@/data/mock/studyProgress'
import type { ID, StudyProgress } from '@/types'
import { mockResponse } from './mockApi'

export function getStudyProgress(): Promise<StudyProgress[]> {
  return mockResponse(mockStudyProgress)
}

export function getStudyProgressByCourse(courseId: ID): Promise<StudyProgress | undefined> {
  return mockResponse(mockStudyProgress.find((progress) => progress.courseId === courseId))
}
