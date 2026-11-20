import { PlaceholderPage } from '@/components/layout/PlaceholderPage'
import { NAV } from '@/routes/navigation'

/** Settings (temporary placeholder until this section is built). */
export default function SettingsPage() {
  return (
    <PlaceholderPage
      page={NAV.settings}
      plannedFeatures={[
        'Profile and academic information',
        'Study preferences: daily hours, preferred times, session length',
        'Notification and reminder preferences',
        'Moodle account connection',
      ]}
    />
  )
}
