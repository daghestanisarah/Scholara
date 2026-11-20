import { useEffect, useState } from 'react'
import { getNotifications } from '@/services/notificationService'

/** Number of unread notifications (0 while loading). */
export function useUnreadNotificationCount(): number {
  const [count, setCount] = useState(0)

  useEffect(() => {
    let active = true
    getNotifications().then((notifications) => {
      if (active) setCount(notifications.filter((notification) => !notification.read).length)
    })
    return () => {
      active = false
    }
  }, [])

  return count
}
