import { PlaceholderPage } from '@/components/layout/PlaceholderPage'
import { NAV } from '@/routes/navigation'

/** Notifications (temporary placeholder until this section is built). */
export default function NotificationsPage() {
  return (
    <PlaceholderPage
      page={NAV.notifications}
      plannedFeatures={[
        'Deadline, exam and overdue reminders',
        'New materials, grades and schedule updates',
        'Unread items highlighted, with mark-as-read',
        'Filters by notification type',
      ]}
    />
  )
}
