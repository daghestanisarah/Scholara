import type { Complexity } from './common'
import type { NotificationType } from './notification'

/** What the student wants to be reminded about, how early, and where. */
export interface NotificationSettings {
  /** On/off per notification type. `overdue` is always on (it can't be turned off). */
  enabledTypes: Record<NotificationType, boolean>
  /** How many days before a deadline reminders start, by the assignment's complexity. */
  reminderLeadDays: Record<Complexity, number>
  /** Email copies (sent once Scholara has a server). In-app notifications are always on. */
  emailEnabled: boolean
}
