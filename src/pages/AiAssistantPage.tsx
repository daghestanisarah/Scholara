import { PlaceholderPage } from '@/components/layout/PlaceholderPage'
import { NAV } from '@/routes/navigation'

/** AI Assistant (temporary placeholder until this section is built). */
export default function AiAssistantPage() {
  return (
    <PlaceholderPage
      page={NAV.assistant}
      plannedFeatures={[
        'Chat to ask questions about your course material',
        'Explanations based on your own lecture slides and notes',
        'Suggested questions for each course',
        'Quick practice questions before exams',
      ]}
    />
  )
}
