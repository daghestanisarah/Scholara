import { Info } from 'lucide-react'
import { TextLink } from '@/components/ui/TextLink'
import { ADD_COURSE_PATH } from '@/routes/paths'

/**
 * For a form that needs a course while the student has none yet (a new account): says what comes
 * first and links to "Add course", instead of an empty course list.
 */
export function NoCoursesNote({ children }: { children: string }) {
  return (
    <div className="flex items-start gap-2 rounded-control bg-primary-50 px-3 py-2 text-sm text-ink">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary-600" />
      <div>
        <p>{children}</p>
        <TextLink to={ADD_COURSE_PATH} className="mt-1">
          Add a course
        </TextLink>
      </div>
    </div>
  )
}
