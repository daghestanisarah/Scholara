import { mockNotificationSettings } from '@/data/mock/notificationSettings'
import type { NotificationSettings } from '@/types'
import { mockResponse } from './mockApi'

export function getNotificationSettings(): Promise<NotificationSettings> {
  return mockResponse(mockNotificationSettings)
}

/** What can change: any of the three parts (each part replaces the stored one). */
export type NotificationSettingsPatch = Partial<NotificationSettings>

/**
 * Saves reminder settings. Overdue alerts always stay on (D-026).
 * Mock: in memory until reload. Later: a PATCH request.
 */
export function updateNotificationSettings(patch: NotificationSettingsPatch): Promise<NotificationSettings> {
  if (patch.enabledTypes) mockNotificationSettings.enabledTypes = { ...patch.enabledTypes, overdue: true }
  if (patch.reminderLeadDays) mockNotificationSettings.reminderLeadDays = { ...patch.reminderLeadDays }
  if (patch.emailEnabled !== undefined) mockNotificationSettings.emailEnabled = patch.emailEnabled
  return mockResponse(mockNotificationSettings)
}
