/**
 * Moodle connection. DEMO ONLY: nothing talks to a real Moodle yet.
 * Connecting just marks the connection as active; syncing only updates the time.
 * A password is never asked for or stored. Later: the backend connects with a Moodle web-service
 * token and does the real sync.
 */
import { mockCourses } from '@/data/mock/courses'
import { mockMoodleConnection } from '@/data/mock/moodleConnection'
import type { MoodleConnection } from '@/types'
import { mockResponse } from './mockApi'

/** Simulated sync time, so the loading state is visible. */
const SYNC_DELAY_MS = 1200

export function getMoodleConnection(): Promise<MoodleConnection> {
  return mockResponse(mockMoodleConnection)
}

/** "Sync now". Mock: no data is downloaded; the time and course count are updated. */
export function syncMoodle(): Promise<MoodleConnection> {
  if (mockMoodleConnection.status !== 'connected') return Promise.reject(new Error('Moodle is not connected'))
  mockMoodleConnection.lastSyncedAt = new Date().toISOString()
  mockMoodleConnection.syncedCourseCount = mockCourses.length
  return mockResponse(mockMoodleConnection, SYNC_DELAY_MS)
}

export interface ConnectMoodleInput {
  siteUrl: string
  username: string
}

/** Mock: marks Moodle as connected with this site and username (no password, no real login). */
export function connectMoodle(input: ConnectMoodleInput): Promise<MoodleConnection> {
  mockMoodleConnection.status = 'connected'
  mockMoodleConnection.siteUrl = input.siteUrl
  mockMoodleConnection.username = input.username
  return mockResponse(mockMoodleConnection)
}

/** Stops syncing. Courses and materials already in Scholara stay. */
export function disconnectMoodle(): Promise<MoodleConnection> {
  mockMoodleConnection.status = 'disconnected'
  delete mockMoodleConnection.username
  return mockResponse(mockMoodleConnection)
}
