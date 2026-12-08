import type { NotificationSettings } from '@/types'

/** The student's reminder settings (defaults: everything on, email off). Changes last until reload. */
export const mockNotificationSettings: NotificationSettings = {
  enabledTypes: {
    deadline_reminder: true,
    overdue: true,
    exam_reminder: true,
    new_material: true,
    grade_posted: true,
    schedule_update: true,
    study_tip: true,
  },
  reminderLeadDays: { low: 2, medium: 4, high: 7 },
  emailEnabled: false,
}
