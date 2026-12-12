import type { ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { formatShortDate, formatTime } from '@/lib/dates'
import type { CourseLookup } from '@/lib/courses'
import { classText, type ClassSpan } from '@/lib/timetable'
import type { StudySession } from '@/types'
import { overlapWhat } from './plannerTime'

interface OverlapWarningProps {
  /** e.g. "This time overlaps" → "This time overlaps a class". */
  lead: string
  sessions: StudySession[]
  classes: ClassSpan[]
  courses: CourseLookup
  /** Extra line under the list, e.g. what saving does. */
  children?: ReactNode
  /** The form announces it as it appears; the details dialog doesn't. */
  live?: boolean
}

/** Amber box listing the sessions and classes a session overlaps (D-022, D-039). Nothing when there are none. */
export function OverlapWarning({ lead, sessions, classes, courses, children, live = false }: OverlapWarningProps) {
  if (sessions.length === 0 && classes.length === 0) return null
  return (
    <div role={live ? 'alert' : undefined} className="rounded-control bg-warning-soft px-3 py-2 text-sm text-warning">
      <p className="flex items-center gap-2 font-medium">
        <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
        {lead} {overlapWhat(sessions.length, classes.length)}
      </p>
      <ul className="mt-1 space-y-0.5 pl-6">
        {sessions.map((conflict) => (
          <li key={conflict.id}>
            {courses.get(conflict.courseId)?.code} · {conflict.title} ({formatShortDate(conflict.start)},{' '}
            {formatTime(conflict.start)}–{formatTime(conflict.end)})
          </li>
        ))}
        {classes.map((span) => (
          <li key={span.key}>Class: {classText(span, courses.get(span.courseId)?.code ?? 'Class')}</li>
        ))}
      </ul>
      {children && <p className="mt-1 pl-6">{children}</p>}
    </div>
  )
}
