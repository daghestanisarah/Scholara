import { mockStudySessions } from '@/data/mock/studySessions'
import type { ID, StudySession, StudySessionStatus } from '@/types'
import { mockResponse } from './mockApi'

/** All study sessions, sorted by start time. */
export function getStudySessions(): Promise<StudySession[]> {
  const sorted = [...mockStudySessions].sort((a, b) => a.start.localeCompare(b.start))
  return mockResponse(sorted)
}

export function getStudySessionsByCourse(courseId: ID): Promise<StudySession[]> {
  return mockResponse(mockStudySessions.filter((session) => session.courseId === courseId))
}

/**
 * Updates a session's status (e.g. the student marks it completed).
 * Mock: changes the in-memory data, so it lasts until the page is reloaded.
 * Later: a PATCH request to the backend.
 */
export function updateStudySessionStatus(
  sessionId: ID,
  status: StudySessionStatus,
): Promise<StudySession> {
  const session = mockStudySessions.find((item) => item.id === sessionId)
  if (!session) return Promise.reject(new Error(`Study session ${sessionId} not found`))
  session.status = status
  return mockResponse(session)
}
