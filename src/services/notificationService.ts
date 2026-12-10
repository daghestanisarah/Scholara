import { mockNotifications } from '@/data/mock/notifications'
import type { AppNotification, ID } from '@/types'
import { mockResponse } from './mockApi'

/** All notifications, newest first. */
export function getNotifications(): Promise<AppNotification[]> {
  const sorted = [...mockNotifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return mockResponse(sorted)
}

/** Marks one notification as read. Mock: in memory until reload. Later: a PATCH request. */
export function markNotificationRead(id: ID): Promise<AppNotification> {
  const notification = mockNotifications.find((item) => item.id === id)
  if (!notification) return Promise.reject(new Error(`Notification ${id} not found`))
  notification.read = true
  return mockResponse(notification)
}

/** Marks one notification as unread again (e.g. Undo). Mock: in memory until reload. Later: a PATCH request. */
export function markNotificationUnread(id: ID): Promise<AppNotification> {
  const notification = mockNotifications.find((item) => item.id === id)
  if (!notification) return Promise.reject(new Error(`Notification ${id} not found`))
  notification.read = false
  return mockResponse(notification)
}

/** Marks every notification as read. Mock: in memory until reload. */
export function markAllNotificationsRead(): Promise<void> {
  mockNotifications.forEach((notification) => {
    notification.read = true
  })
  return mockResponse(undefined)
}
