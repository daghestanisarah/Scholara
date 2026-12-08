import type { ISODateString } from './common'

export type MoodleConnectionStatus = 'connected' | 'disconnected'

/** The link to the university's Moodle (mock only: nothing is fetched yet). */
export interface MoodleConnection {
  status: MoodleConnectionStatus
  /** e.g. "https://moodle.example.edu". Kept after disconnecting, to prefill a new connection. */
  siteUrl?: string
  /** Moodle username. A password is never asked for or stored. */
  username?: string
  /** Absent = never synced. */
  lastSyncedAt?: ISODateString
  /** Courses the last sync found. */
  syncedCourseCount: number
}
