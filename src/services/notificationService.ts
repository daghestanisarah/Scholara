import { mockNotifications } from '@/data/mock/notifications'
import type { AppNotification, ID } from '@/types'
import { IS_SUPABASE } from './dataSource'
import { mockResponse } from './mockApi'
import { supabaseNotificationService } from './supabase/notificationService'

/** The notification functions; each data source implements all of them (D-053, part 6: D-062). */
export interface NotificationService {
  /** All notifications, newest first. */
  getNotifications(): Promise<AppNotification[]>
  markNotificationRead(id: ID): Promise<AppNotification>
  /** Marks one notification as unread again (e.g. Undo). */
  markNotificationUnread(id: ID): Promise<AppNotification>
  markAllNotificationsRead(): Promise<void>
}

function setRead(id: ID, read: boolean): Promise<AppNotification> {
  const notification = mockNotifications.find((item) => item.id === id)
  if (!notification) return Promise.reject(new Error(`Notification ${id} not found`))
  notification.read = read
  return mockResponse(notification)
}

/** Mock: read states are in memory until the page is reloaded. */
const mockNotificationService: NotificationService = {
  getNotifications() {
    return mockResponse([...mockNotifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  },

  markNotificationRead: (id) => setRead(id, true),
  markNotificationUnread: (id) => setRead(id, false),

  markAllNotificationsRead() {
    mockNotifications.forEach((notification) => {
      notification.read = true
    })
    return mockResponse(undefined)
  },
}

export const {
  getNotifications,
  markNotificationRead,
  markNotificationUnread,
  markAllNotificationsRead,
}: NotificationService = IS_SUPABASE ? supabaseNotificationService : mockNotificationService
