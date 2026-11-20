import type { ID, ISODateString, Priority, RelatedItem } from './common'

export type NotificationType =
  | 'deadline_reminder'
  | 'overdue'
  | 'exam_reminder'
  | 'new_material'
  | 'grade_posted'
  | 'schedule_update'
  | 'study_tip'

/**
 * In-app notification / reminder.
 * Named `AppNotification` (not `Notification`) to avoid clashing with the
 * browser's built-in global `Notification` type.
 */
export interface AppNotification {
  id: ID
  type: NotificationType
  title: string
  message: string
  createdAt: ISODateString
  read: boolean
  priority: Priority
  courseId?: ID
  relatedTo?: RelatedItem
}
