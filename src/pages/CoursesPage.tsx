import { PlaceholderPage } from '@/components/layout/PlaceholderPage'
import { NAV } from '@/routes/navigation'

/** My Courses (temporary placeholder until this section is built). */
export default function CoursesPage() {
  return (
    <PlaceholderPage
      page={NAV.courses}
      plannedFeatures={[
        'A card for each enrolled course with instructor, class times and progress',
        'Course detail pages with assignments, materials and exams',
        'Current grade and topic completion per course',
        'Moodle sync status',
      ]}
    />
  )
}
