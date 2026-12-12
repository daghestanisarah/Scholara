import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { markNotificationAsRead } from '@/hooks/useNotifications'
import { cn } from '@/lib/cn'
import { notificationTarget } from '@/lib/notificationTarget'
import type { AppNotification } from '@/types'

interface NotificationActionProps {
  notification: AppNotification
  /** Called after the click marked it read (e.g. to close the bell panel). */
  onActivate?: () => void
  className?: string
  children: ReactNode
}

/**
 * Makes a notification row clickable (bell panel + Overview card, D-027):
 * - with a destination (`notificationTarget`): a link that marks it read and goes there;
 * - without one (e.g. a study tip): a "Mark as read" button while unread;
 * - read and without a destination: plain, not interactive.
 */
export function NotificationAction({ notification, onActivate, className, children }: NotificationActionProps) {
  const target = notificationTarget(notification)
  const activate = () => {
    void markNotificationAsRead(notification.id)
    onActivate?.()
  }
  const interactive = cn('block w-full text-left transition-colors hover:bg-canvas', className)

  if (target) {
    return (
      <Link to={target} onClick={activate} className={interactive}>
        {children}
      </Link>
    )
  }
  if (!notification.read) {
    return (
      <button type="button" onClick={activate} aria-label={`Mark as read: ${notification.title}`} className={interactive}>
        {children}
      </button>
    )
  }
  return <div className={cn('block', className)}>{children}</div>
}
