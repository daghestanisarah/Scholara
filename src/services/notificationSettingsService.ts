import { mockNotificationSettings } from '@/data/mock/notificationSettings'
import type { NotificationSettings } from '@/types'
import { IS_SUPABASE } from './dataSource'
import { mockResponse } from './mockApi'
import { supabaseNotificationSettingsService } from './supabase/notificationSettingsService'

/** What can change: any of the three parts (each part replaces the stored one). */
export type NotificationSettingsPatch = Partial<NotificationSettings>

/** The notification-settings functions; each data source implements both (D-053). */
export interface NotificationSettingsService {
  getNotificationSettings(): Promise<NotificationSettings>
  /** Saves reminder settings. Overdue alerts always stay on (D-026). */
  updateNotificationSettings(patch: NotificationSettingsPatch): Promise<NotificationSettings>
}

/** Mock: in memory until reload. */
const mockNotificationSettingsService: NotificationSettingsService = {
  getNotificationSettings() {
    return mockResponse(mockNotificationSettings)
  },

  updateNotificationSettings(patch) {
    if (patch.enabledTypes) mockNotificationSettings.enabledTypes = { ...patch.enabledTypes, overdue: true }
    if (patch.reminderLeadDays) mockNotificationSettings.reminderLeadDays = { ...patch.reminderLeadDays }
    if (patch.emailEnabled !== undefined) mockNotificationSettings.emailEnabled = patch.emailEnabled
    return mockResponse(mockNotificationSettings)
  },
}

export const { getNotificationSettings, updateNotificationSettings }: NotificationSettingsService = IS_SUPABASE ? supabaseNotificationSettingsService : mockNotificationSettingsService
