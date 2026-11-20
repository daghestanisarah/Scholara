import { mockNotifications } from '@/data/mock/notifications'
import type { AppNotification } from '@/types'
import { mockResponse } from './mockApi'

/** All notifications, newest first. */
export function getNotifications(): Promise<AppNotification[]> {
  const sorted = [...mockNotifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return mockResponse(sorted)
}
