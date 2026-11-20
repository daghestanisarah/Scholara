import { PlaceholderPage } from '@/components/layout/PlaceholderPage'
import { NAV } from '@/routes/navigation'

/** Assignments (temporary placeholder until this section is built). */
export default function AssignmentsPage() {
  return (
    <PlaceholderPage
      page={NAV.assignments}
      plannedFeatures={[
        'All assignments, projects and exams in one list',
        'Filters by course, status and complexity',
        'Complexity-based reminders: harder tasks are flagged earlier',
        'Project milestones with progress tracking',
      ]}
    />
  )
}
