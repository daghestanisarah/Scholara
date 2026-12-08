import { assignmentDetailsPath, materialDetailsPath, materialsPath, ROUTES } from '@/routes/paths'
import type { AppNotification } from '@/types'

/**
 * Where clicking a notification takes the student (D-027), used by the bell panel and the
 * Overview reminders card. Null = nothing to open: the click only marks it read.
 * The type is checked first: schedule updates are about the study plan, even when they
 * mention an exam.
 */
export function notificationTarget(notification: Pick<AppNotification, 'type' | 'relatedTo' | 'courseId'>): string | null {
  if (notification.type === 'schedule_update') return ROUTES.PLANNER

  const related = notification.relatedTo
  if (related) {
    switch (related.type) {
      case 'assignment':
      case 'project':
      case 'exam':
        return assignmentDetailsPath(related.id)
      case 'material':
        return materialDetailsPath(related.id)
      case 'task':
        return ROUTES.PLANNER
    }
  }

  if (notification.type === 'new_material' && notification.courseId) return materialsPath(notification.courseId)
  return null
}
