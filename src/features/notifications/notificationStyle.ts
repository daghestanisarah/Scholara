import {
  Award,
  CalendarClock,
  Clock,
  FileText,
  GraduationCap,
  Lightbulb,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import type { NotificationType } from '@/types'

/**
 * Icon + tinted tile per notification type (status colors per DESIGN_SYSTEM.md), shared by
 * the bell panel and the Overview reminders card so both look the same.
 */
export const NOTIFICATION_TYPE_STYLE: Record<NotificationType, { icon: LucideIcon; tile: string; label: string }> = {
  overdue: { icon: TriangleAlert, tile: 'bg-danger-soft text-danger', label: 'Overdue' },
  deadline_reminder: { icon: Clock, tile: 'bg-warning-soft text-warning', label: 'Deadline' },
  exam_reminder: { icon: GraduationCap, tile: 'bg-primary-50 text-primary-600', label: 'Exam' },
  new_material: { icon: FileText, tile: 'bg-primary-50 text-primary-600', label: 'New material' },
  grade_posted: { icon: Award, tile: 'bg-success-soft text-success', label: 'Grade' },
  schedule_update: { icon: CalendarClock, tile: 'bg-primary-50 text-primary-600', label: 'Schedule' },
  study_tip: { icon: Lightbulb, tile: 'bg-canvas text-ink-muted', label: 'Tip' },
}
