import { PlaceholderPage } from '@/components/layout/PlaceholderPage'
import { NAV } from '@/routes/navigation'

/** Study Materials (temporary placeholder until this section is built). */
export default function StudyMaterialsPage() {
  return (
    <PlaceholderPage
      page={NAV.materials}
      plannedFeatures={[
        'Slides, notes and readings organized by course and week',
        'Automatic summaries with key points',
        'Upload your own notes alongside Moodle materials',
        'Search across all your materials',
      ]}
    />
  )
}
