import { mockStudySessions } from '@/data/mock/studySessions'
import type { ID, StudySession } from '@/types'
import { mockResponse } from './mockApi'

/** All study sessions, sorted by start time. */
export function getStudySessions(): Promise<StudySession[]> {
  const sorted = [...mockStudySessions].sort((a, b) => a.start.localeCompare(b.start))
  return mockResponse(sorted)
}

export function getStudySessionsByCourse(courseId: ID): Promise<StudySession[]> {
  return mockResponse(mockStudySessions.filter((session) => session.courseId === courseId))
}
