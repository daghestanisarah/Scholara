import { PlaceholderPage } from '@/components/layout/PlaceholderPage'
import { NAV } from '@/routes/navigation'

/** Overview (temporary placeholder until the dashboard is built). */
export default function HomePage() {
  return (
    <PlaceholderPage
      page={NAV.overview}
      plannedFeatures={[
        'Today’s study sessions and classes at a glance',
        'Upcoming deadlines, ordered by urgency and complexity',
        'Countdown to your next exams',
        'Weekly study progress across all courses',
        'Latest reminders and updates',
      ]}
    />
  )
}
