import type { ReactNode } from 'react'
import { Info } from 'lucide-react'
import { CourseLabel } from '@/components/course/CourseLabel'
import {
  ACADEMIC_CATEGORY_ICON,
  ACADEMIC_CATEGORY_LABEL,
  countdownText,
  eventDateText,
  eventStartsSoon,
  isVague,
  parseDateOnly,
} from '@/lib/academicCalendar'
import { cn } from '@/lib/cn'
import type { AcademicEvent, Course } from '@/types'

interface AcademicEventDetailsProps {
  event: AcademicEvent
  course?: Course
  weekOne: Date | null
  now: Date
}

/**
 * The details of one academic date (Semester calendar, and the Study Planner's read-only view):
 * type, when, countdown, course, note, and where it came from.
 */
export function AcademicEventDetails({ event, course, weekOne, now }: AcademicEventDetailsProps) {
  const Icon = ACADEMIC_CATEGORY_ICON[event.category]
  const countdown = countdownText(event, now)
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-primary-50 text-primary-600">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm text-ink-muted">{ACADEMIC_CATEGORY_LABEL[event.category]}</p>
          <p className="font-medium text-ink">{eventDateText(event, weekOne)}</p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <Fact label="When">
          <span className={cn(eventStartsSoon(event, now) ? 'text-warning' : 'text-ink')}>
            {countdown.charAt(0).toUpperCase() + countdown.slice(1)}
          </span>
        </Fact>
        <Fact label="Course">{course ? <CourseLabel course={course} /> : 'All courses'}</Fact>
      </dl>

      {isVague(event) && (
        <p className="flex gap-1.5 text-sm text-ink-muted">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          The exact dates aren’t announced yet. Scholara plans for the earliest possible day,{' '}
          {parseDateOnly(event.start).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}.
        </p>
      )}

      {event.note && <p className="text-sm whitespace-pre-wrap text-ink">{event.note}</p>}

      <div className="border-t border-line pt-4 text-sm">
        {event.source === 'calendar_upload' ? (
          <>
            <p className="text-ink-muted">From your uploaded calendar</p>
            {event.originalText && (
              <blockquote className="mt-1.5 rounded-control border border-line bg-canvas px-3 py-2 text-ink">
                {event.originalText}
              </blockquote>
            )}
          </>
        ) : (
          <p className="text-ink-muted">Added by you</p>
        )}
      </div>
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="truncate font-medium text-ink">{children}</dd>
    </div>
  )
}
