import { PlaceholderPage } from '@/components/layout/PlaceholderPage'
import { NAV } from '@/routes/navigation'

/** Study Planner (temporary placeholder until this section is built). */
export default function StudyPlannerPage() {
  return (
    <PlaceholderPage
      page={NAV.planner}
      plannedFeatures={[
        'Weekly calendar combining your classes and study sessions',
        'Automatically generated sessions based on deadlines and your preferences',
        'Mark sessions as completed and reschedule missed ones',
        'Daily and weekly study-hour goals',
      ]}
    />
  )
}
