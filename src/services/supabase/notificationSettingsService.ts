/** The notification settings in Supabase: three columns of the student's `preferences` row (D-053). */
import type { NotificationSettingsService } from '@/services/notificationSettingsService'
import { requireUserId, rowsOrThrow, supabase } from './client'
import { notificationSettingsToRow, toNotificationSettings } from './rows'

const COLUMNS = 'notification_types, reminder_lead_days, email_reminders'

export const supabaseNotificationSettingsService: NotificationSettingsService = {
  async getNotificationSettings() {
    return toNotificationSettings(rowsOrThrow(await supabase().from('preferences').select(COLUMNS).single()))
  },

  async updateNotificationSettings(patch) {
    const userId = await requireUserId()
    const row = rowsOrThrow(
      await supabase()
        .from('preferences')
        .update(notificationSettingsToRow(patch))
        .eq('user_id', userId)
        .select(COLUMNS)
        .single(),
    )
    return toNotificationSettings(row)
  },
}
