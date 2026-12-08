import { BellOff } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { NotificationAction } from '@/features/notifications/NotificationAction'
import { NOTIFICATION_TYPE_STYLE } from '@/features/notifications/notificationStyle'
import { cn } from '@/lib/cn'
import { formatRelativeTime } from '@/lib/dates'
import type { AppNotification } from '@/types'
import type { CourseLookup } from './overviewSelectors'

interface RemindersCardProps {
  /** Newest visible notifications (types switched off in Settings are already left out). */
  notifications: AppNotification[]
  /** False while the shared notification store loads. */
  loaded: boolean
  unreadCount: number
  courses: CourseLookup
  now: Date
  className?: string
}

/**
 * Row 4: newest reminders and updates, from the shared notification store (the bell shows the
 * same ones). Each row opens what it is about, like the bell panel (D-027).
 */
export function RemindersCard({ notifications, loaded, unreadCount, courses, now, className }: RemindersCardProps) {
  return (
    <Card className={className}>
      <CardHeader
        title="Latest reminders and updates"
        description={!loaded ? 'Loading…' : unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
      />

      {!loaded ? (
        <div aria-hidden="true" className="space-y-4">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-12 rounded bg-line" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState icon={BellOff} title="No notifications" description="Reminders and updates will appear here." />
      ) : (
        <ul className="-my-2 divide-y divide-line">
          {notifications.map((notification) => {
            const { icon: Icon, tile } = NOTIFICATION_TYPE_STYLE[notification.type]
            const course = notification.courseId ? courses.get(notification.courseId) : undefined

            return (
              <li key={notification.id} className="py-1">
                <NotificationAction
                  notification={notification}
                  className="-mx-2 flex gap-3 rounded-control px-2 py-2 sm:gap-4"
                >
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
                </NotificationAction>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
