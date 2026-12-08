import { itemPath } from '@/lib/itemPath'
import { materialsPath, ROUTES } from '@/routes/paths'
import type { AppNotification } from '@/types'

/**
 * Where clicking a notification takes the student (D-027), used by the bell panel and the
 * Overview reminders card. Null = nothing to open: the click only marks it read.
 * The type is checked first: schedule updates are about the study plan, even when they
 * mention an exam.
 */
export function notificationTarget(notification: Pick<AppNotification, 'type' | 'relatedTo' | 'courseId'>): string | null {
  if (notification.type === 'schedule_update') return ROUTES.PLANNER
  if (notification.relatedTo) return itemPath(notification.relatedTo)
  if (notification.type === 'new_material' && notification.courseId) return materialsPath(notification.courseId)
  return null
}
