/**
 * Notifications in Supabase (part 6, D-062): the list and its read states. Nothing creates new ones
 * yet (real reminders are a later backend step), so a new account's bell is empty.
 */
import type { NotificationService } from '@/services/notificationService'
import type { AppNotification, ID } from '@/types'
import { isUuid, requireUserId, rowsOrThrow, supabase } from './client'
import { toNotification } from './rows'

async function setRead(id: ID, read: boolean): Promise<AppNotification> {
  const notFound = new Error(`Notification ${id} not found`)
  if (!isUuid(id)) throw notFound
  const { data, error } = await supabase().from('notifications').update({ read }).eq('id', id).select('*').maybeSingle()
  if (error) throw error
  if (!data) throw notFound
  return toNotification(data)
}

export const supabaseNotificationService: NotificationService = {
  async getNotifications() {
    // The newest 1000 (the API's limit per request) are far more than the bell can show
    const rows = await supabase().from('notifications').select('*').order('created_at', { ascending: false }).order('id')
    return rowsOrThrow(rows).map(toNotification)
  },

  markNotificationRead: (id) => setRead(id, true),
  markNotificationUnread: (id) => setRead(id, false),

  async markAllNotificationsRead() {
    const { error } = await supabase().from('notifications').update({ read: true }).eq('user_id', await requireUserId()).eq('read', false)
    if (error) throw error
  },
}
