/**
 * Moodle connection. DEMO ONLY, in both data sources: nothing talks to a real Moodle yet, and nothing
 * is saved. Connecting just marks the connection as active; syncing only updates the time.
 * A password is never asked for or stored. Later: the backend connects with a Moodle web-service
 * token and does the real sync.
 *
 * Mock mode starts connected, as the demo student. A real account (supabase mode) starts not connected,
 * and the demo connection is forgotten on sign-out, so the next account never sees it (D-062).
 */
import { mockMoodleConnection } from '@/data/mock/moodleConnection'
import { onAccountChange } from '@/hooks/useAuth'
import { isMoodleCourse } from '@/lib/courses'
import type { MoodleConnection } from '@/types'
import { getCourses } from './courseService'
import { IS_SUPABASE } from './dataSource'
import { mockResponse } from './mockApi'

/** Simulated sync time, so the loading state is visible. */
const SYNC_DELAY_MS = 1200

const notConnected = (): MoodleConnection => ({ status: 'disconnected', syncedCourseCount: 0 })

let connection: MoodleConnection = IS_SUPABASE ? notConnected() : mockMoodleConnection

if (IS_SUPABASE) {
  onAccountChange(() => {
    connection = notConnected()
  })
}

export function getMoodleConnection(): Promise<MoodleConnection> {
  return mockResponse(connection)
}

/** "Sync now". No data is downloaded; the time and the number of courses from Moodle are updated. */
export async function syncMoodle(): Promise<MoodleConnection> {
  if (connection.status !== 'connected') throw new Error('Moodle is not connected')
  const [courses] = await Promise.all([getCourses(), mockResponse(undefined, SYNC_DELAY_MS)])
  connection.lastSyncedAt = new Date().toISOString()
  connection.syncedCourseCount = courses.filter(isMoodleCourse).length
  return mockResponse(connection, 0)
}

export interface ConnectMoodleInput {
  siteUrl: string
  username: string
}

/** Marks Moodle as connected with this site and username (no password, no real login). */
export function connectMoodle(input: ConnectMoodleInput): Promise<MoodleConnection> {
  connection.status = 'connected'
  connection.siteUrl = input.siteUrl
  connection.username = input.username
  return mockResponse(connection)
}

/** Stops syncing. Courses and materials already in Scholara stay. */
export function disconnectMoodle(): Promise<MoodleConnection> {
  connection.status = 'disconnected'
  delete connection.username
  return mockResponse(connection)
}
