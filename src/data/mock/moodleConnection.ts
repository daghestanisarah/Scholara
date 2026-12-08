import type { MoodleConnection } from '@/types'
import { hoursAgo } from './dateHelpers'

/** FICTIONAL Moodle site (reserved example.edu domain). Connected, last synced 2 hours ago. */
export const mockMoodleConnection: MoodleConnection = {
  status: 'connected',
  siteUrl: 'https://moodle.example.edu',
  username: 'lina.haddad',
  lastSyncedAt: hoursAgo(2),
  syncedCourseCount: 5,
}
