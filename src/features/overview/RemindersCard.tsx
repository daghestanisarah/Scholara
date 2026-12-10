import { Card, CardHeader } from '@/components/ui/Card'
import { NotificationAction } from '@/features/notifications/NotificationAction'
import { NOTIFICATION_TYPE_STYLE } from '@/features/notifications/notificationStyle'
import { cn } from '@/lib/cn'
import { formatRelativeTime } from '@/lib/dates'
import type { AppNotification } from '@/types'
import type { CourseLookup } from './overviewSelectors'

interface RemindersCardProps {
  /** Up to 3 newest unread reminders (`selectUnreadReminders`); the card isn't rendered when empty. */
  reminders: AppNotification[]
  /** Unread notifications in the bell beyond the ones shown here. */
  moreCount: number
  courses: CourseLookup
  now: Date
  /** Opens the bell panel (shared top-bar popover store). */
  onOpenNotifications: () => void
  className?: string
}

/**
 * Last on the Overview (D-033): the newest unread reminders from the shared notification store, in
 * compact rows. Each row opens what it is about, like the bell panel (D-027). The page hides the
 * card when nothing is unread.
 */
export function RemindersCard({ reminders, moreCount, courses, now, onOpenNotifications, className }: RemindersCardProps) {
  return (
    <Card className={className}>
      <CardHeader
        title="Latest reminders"
        className="mb-2"
        action={
          moreCount > 0 && (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="rounded-control text-sm font-medium whitespace-nowrap text-primary-600 transition-colors hover:text-primary-700"
            >
              {moreCount} more in notifications
            </button>
          )
        }
      />

      <ul className="-mb-2 divide-y divide-line">
        {reminders.map((notification) => {
          const { icon: Icon, tile } = NOTIFICATION_TYPE_STYLE[notification.type]
          const course = notification.courseId ? courses.get(notification.courseId) : undefined
          return (
            <li key={notification.id} className="py-0.5">
              <NotificationAction notification={notification} className="-mx-2 flex items-center gap-3 rounded-control px-2 py-2">
                <div className={cn('flex size-8 shrink-0 items-center justify-center rounded-control', tile)}>
                  <Icon aria-hidden="true" className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {notification.title}
                    <span className="sr-only"> (unread)</span>
                  </p>
                  <p className="truncate text-xs text-ink-muted">{notification.message}</p>
                </div>
                <p className="shrink-0 text-right text-xs text-ink-muted">
                  {course && <span className="block font-medium text-primary-600">{course.code}</span>}
                  <time dateTime={notification.createdAt}>{formatRelativeTime(notification.createdAt, now)}</time>
                </p>
              </NotificationAction>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
