import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, BellOff, CheckCheck, Settings } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { NotificationAction } from '@/components/notifications/NotificationAction'
import { NOTIFICATION_TYPE_STYLE } from '@/components/notifications/notificationStyle'
import { useDismiss } from '@/hooks/useDismiss'
import { markAllNotificationsAsRead, useNotifications } from '@/hooks/useNotifications'
import { useNow } from '@/hooks/useNow'
import { cn } from '@/lib/cn'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { formatRelativeTime, startOfDay } from '@/lib/dates'
import { SETTINGS_ANCHOR, settingsPath } from '@/routes/paths'
import { getCourses } from '@/services/courseService'
import type { AppNotification, Course, ID } from '@/types'

type Filter = 'all' | 'unread'

interface NotificationBellProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * The bell in the top bar and its dropdown panel: the only place notifications are listed (D-027).
 * Reads the shared notification store, so the count, the panel and the Overview card always agree.
 */
export function NotificationBell({ open, onOpenChange }: NotificationBellProps) {
  const { notifications, unreadCount, loaded } = useNotifications()
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  // Escape / outside click. Focus goes back to the bell unless the click moved it somewhere else.
  // Closed by a navigation (a row or link was clicked): if focus was lost with the panel, bring it back
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !open && document.activeElement === document.body) buttonRef.current?.focus()
    // Opened from elsewhere on the page (the Overview's "N more in notifications"): move focus to the
    // bell, so Tab continues into the panel and Escape closes it
    if (!wasOpen.current && open && !containerRef.current?.contains(document.activeElement)) buttonRef.current?.focus()
    wasOpen.current = open
  }, [open])

  useDismiss(containerRef, open, () => {
    if (containerRef.current?.contains(document.activeElement)) buttonRef.current?.focus()
    onOpenChange(false)
  })

  return (
    <div ref={containerRef} className="relative">
      <Button
        ref={buttonRef}
        variant="ghost"
        icon={Bell}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
      />
      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 right-2 size-2 rounded-full bg-primary-600 ring-2 ring-surface"
        />
      )}

      {open && (
        <NotificationPanel
          id={panelId}
          notifications={notifications}
          unreadCount={unreadCount}
          loaded={loaded}
          onNavigate={() => onOpenChange(false)}
        />
      )}
    </div>
  )
}

interface NotificationPanelProps {
  id: string
  notifications: AppNotification[]
  unreadCount: number
  loaded: boolean
  onNavigate: () => void
}

function NotificationPanel({ id, notifications, unreadCount, loaded, onNavigate }: NotificationPanelProps) {
  const now = useNow()
  const [filter, setFilter] = useState<Filter>('all')
  const courses = useCourseCodes()

  const shown = filter === 'unread' ? notifications.filter((notification) => !notification.read) : notifications
  const todayStart = startOfDay(now).getTime()
  const groups = [
    { label: 'Today', items: shown.filter((n) => new Date(n.createdAt).getTime() >= todayStart) },
    { label: 'Earlier', items: shown.filter((n) => new Date(n.createdAt).getTime() < todayStart) },
  ].filter((group) => group.items.length > 0)

  return (
    <div
      id={id}
      role="region"
      aria-label="Notifications"
      className={cn(
        'z-40 flex max-h-popover flex-col rounded-overlay border border-line bg-surface shadow-overlay',
        // Phones: full width under the top bar. From sm: anchored under the bell on the right.
        'fixed inset-x-2 top-18 sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96',
      )}
    >
      <div className="flex items-start justify-between gap-3 px-4 pt-3.5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">Notifications</h2>
          <p className="text-xs text-ink-muted">{loaded ? `${unreadCount} unread` : 'Loading…'}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          icon={CheckCheck}
          disabled={unreadCount === 0}
          onClick={() => void markAllNotificationsAsRead()}
          className="-mr-2 shrink-0"
        >
          Mark all as read
        </Button>
      </div>

      <div className="px-4 pt-2 pb-3">
        <SegmentedControl
          label="Show"
          options={[
            { value: 'all', label: 'All' },
            { value: 'unread', label: 'Unread', count: unreadCount },
          ]}
          value={filter}
          onChange={setFilter}
          fullWidth
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto border-t border-line">
        {!loaded ? (
          <div aria-hidden="true" className="space-y-3 p-4">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-12 rounded bg-line" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="py-4">
            <EmptyState
              icon={BellOff}
              title="You're all caught up"
              description={filter === 'unread' ? 'No unread notifications.' : 'Reminders and updates will appear here.'}
            />
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.label} aria-label={group.label}>
              <h3 className="px-4 pt-3 pb-1 text-xs font-medium text-ink-muted">{group.label}</h3>
              <ul>
                {group.items.map((notification) => (
                  <li key={notification.id}>
                    <NotificationRow
                      notification={notification}
                      courseCode={notification.courseId ? courses.get(notification.courseId) : undefined}
                      now={now}
                      onNavigate={onNavigate}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>

      <div className="border-t border-line p-1.5">
        <Link
          to={settingsPath(SETTINGS_ANCHOR.notifications)}
          onClick={onNavigate}
          className="flex h-9 items-center gap-2.5 rounded-control px-2.5 text-sm text-ink transition-colors hover:bg-canvas"
        >
          <Settings aria-hidden="true" className="size-4 text-ink-muted" />
          Notification settings
        </Link>
      </div>
    </div>
  )
}

interface NotificationRowProps {
  notification: AppNotification
  courseCode?: { code: string; color: Course['color'] }
  now: Date
  onNavigate: () => void
}

function NotificationRow({ notification, courseCode, now, onNavigate }: NotificationRowProps) {
  const { icon: Icon, tile } = NOTIFICATION_TYPE_STYLE[notification.type]
  const unread = !notification.read

  return (
    <NotificationAction
      notification={notification}
      onActivate={onNavigate}
      className={cn('flex gap-3 px-4 py-3', unread && 'bg-primary-50/60')}
    >
      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-control', tile)}>
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-sm text-ink', unread ? 'font-semibold' : 'font-medium')}>
          {notification.title}
          {unread && <span className="sr-only"> (unread)</span>}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-xs text-ink-muted">{notification.message}</span>
        <span className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
          {courseCode && (
            <>
              <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', COURSE_ACCENT[courseCode.color].line)} />
              <span className="font-medium text-ink">{courseCode.code}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <time dateTime={notification.createdAt}>{formatRelativeTime(notification.createdAt, now)}</time>
        </span>
      </span>
      {unread && <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-primary-600" />}
    </NotificationAction>
  )
}

/** Course code + accent per course ID, loaded through the service once per panel. */
function useCourseCodes(): Map<ID, { code: string; color: Course['color'] }> {
  const [courses, setCourses] = useState<Course[]>([])
  useEffect(() => {
    let active = true
    getCourses()
      .then((loaded) => active && setCourses(loaded))
      .catch(() => {
        // Without courses the rows simply show no course code
      })
    return () => {
      active = false
    }
  }, [])
  return useMemo(() => new Map(courses.map((course) => [course.id, { code: course.code, color: course.color }])), [courses])
}
