import {
  Award,
  BellOff,
  CalendarClock,
  Clock,
  FileText,
  GraduationCap,
  Lightbulb,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { TextLink } from '@/components/ui/TextLink'
import { cn } from '@/lib/cn'
import { formatRelativeTime } from '@/lib/dates'
import { ROUTES } from '@/routes/paths'
import type { AppNotification, NotificationType } from '@/types'
import type { CourseLookup } from './overviewSelectors'

/** Icon + tinted tile per notification type (status colors per DESIGN_SYSTEM.md). */
const TYPE_STYLE: Record<NotificationType, { icon: LucideIcon; tile: string }> = {
  overdue: { icon: TriangleAlert, tile: 'bg-danger-soft text-danger' },
  deadline_reminder: { icon: Clock, tile: 'bg-warning-soft text-warning' },
  exam_reminder: { icon: GraduationCap, tile: 'bg-primary-50 text-primary-600' },
  new_material: { icon: FileText, tile: 'bg-primary-50 text-primary-600' },
  grade_posted: { icon: Award, tile: 'bg-success-soft text-success' },
  schedule_update: { icon: CalendarClock, tile: 'bg-primary-50 text-primary-600' },
  study_tip: { icon: Lightbulb, tile: 'bg-canvas text-ink-muted' },
}

interface RemindersCardProps {
  notifications: AppNotification[]
  unreadCount: number
  courses: CourseLookup
  now: Date
  className?: string
}

/** Row 4: newest reminders and updates. */
export function RemindersCard({ notifications, unreadCount, courses, now, className }: RemindersCardProps) {
  return (
    <Card className={className}>
      <CardHeader
        title="Latest reminders and updates"
        description={unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
        action={<TextLink to={ROUTES.NOTIFICATIONS}>View all</TextLink>}
      />

      {notifications.length === 0 ? (
        <EmptyState icon={BellOff} title="No notifications" description="Reminders and updates will appear here." />
      ) : (
        <ul className="-my-3 divide-y divide-line">
          {notifications.map((notification) => {
            const { icon: Icon, tile } = TYPE_STYLE[notification.type]
            const course = notification.courseId ? courses.get(notification.courseId) : undefined

            return (
              <li key={notification.id} className="flex gap-3 py-3 sm:gap-4">
                <div className={cn('flex size-9 shrink-0 items-center justify-center rounded-control', tile)}>
                  <Icon aria-hidden="true" className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-ink">
                      {notification.title}
                      {!notification.read && (
                        <span className="ml-2 inline-block size-2 rounded-full bg-primary-600 align-middle">
                          <span className="sr-only">(unread)</span>
                        </span>
                      )}
                    </p>
                    <time dateTime={notification.createdAt} className="shrink-0 text-xs text-ink-muted">
                      {formatRelativeTime(notification.createdAt, now)}
                    </time>
                  </div>
                  <p className="mt-0.5 text-sm text-ink-muted">{notification.message}</p>
                  {course && <p className="mt-1 text-xs font-medium text-primary-600">{course.code}</p>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
