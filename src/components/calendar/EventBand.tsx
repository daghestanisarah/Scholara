import { ACADEMIC_CATEGORY_ICON, isVague } from '@/lib/academicCalendar'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import type { AcademicEvent, Course } from '@/types'
import { EVENT_LOOK_CLASS, eventLook } from './eventStyle'

interface EventBandProps {
  event: AcademicEvent
  /** Full description for screen readers, e.g. "Final exams, January (dates TBA)". */
  label: string
  /** The course it belongs to (shows its accent dot). */
  course?: Course
  continuesBefore?: boolean
  continuesAfter?: boolean
  /**
   * A later segment of an event already shown in an earlier week row: hidden from screen readers
   * and the Tab order (the first segment is the button they use), still clickable.
   */
  continuation?: boolean
  onOpen: (event: AcademicEvent) => void
  className?: string
}

/** One academic date on a calendar row: a band across its days (or a chip for one day). Opens the date's details. */
export function EventBand({ event, label, course, continuesBefore, continuesAfter, continuation, onOpen, className }: EventBandProps) {
  const look = eventLook(event)
  const Icon = ACADEMIC_CATEGORY_ICON[event.category]
  return (
    <button
      type="button"
      onClick={() => onOpen(event)}
      aria-label={continuation ? undefined : label}
      aria-hidden={continuation ? true : undefined}
      tabIndex={continuation ? -1 : undefined}
      title={label}
      className={cn(
        'flex h-6 min-w-0 items-center gap-1 rounded-control px-1.5 text-left text-xs font-medium transition-shadow hover:shadow-raised',
        EVENT_LOOK_CLASS[look],
        continuesBefore && 'rounded-l-none border-l-0',
        continuesAfter && 'rounded-r-none border-r-0',
        className,
      )}
    >
      {look === 'day' && <Icon aria-hidden="true" className="size-3.5 shrink-0 text-ink-muted" />}
      {course && <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', COURSE_ACCENT[course.color].line)} />}
      <span className="truncate">
        {event.title}
        {isVague(event) && <span className="font-normal"> (dates TBA)</span>}
      </span>
    </button>
  )
}
