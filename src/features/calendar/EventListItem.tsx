import { ACADEMIC_CATEGORY_ICON, countdownText, eventDateText, eventStartsSoon, eventTiming } from '@/lib/academicCalendar'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import type { AcademicEvent, Course } from '@/types'

interface EventListItemProps {
  event: AcademicEvent
  course?: Course
  weekOne: Date | null
  now: Date
  /** Show the countdown ("starts in ~3 weeks") on the right. */
  showCountdown?: boolean
  onOpen: (event: AcademicEvent) => void
}

/** One date in a list (Coming up, All dates, a day's dates): icon, name, when; opens the details. */
export function EventListItem({ event, course, weekOne, now, showCountdown = false, onOpen }: EventListItemProps) {
  const Icon = ACADEMIC_CATEGORY_ICON[event.category]
  const past = eventTiming(event, now).timing === 'past'
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(event)}
        className="flex w-full items-start gap-3 rounded-control px-2 py-2 text-left hover:bg-canvas"
      >
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-control bg-canvas text-ink-muted">
          <Icon aria-hidden="true" className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('flex items-center gap-1.5 text-sm font-medium', past ? 'text-ink-muted' : 'text-ink')}>
            {course && <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', COURSE_ACCENT[course.color].line)} />}
            <span className="truncate">{event.title}</span>
          </span>
          <span className="block text-xs text-ink-muted">
            {eventDateText(event, weekOne)}
            {course && ` · ${course.code}`}
          </span>
        </span>
        {showCountdown && (
          <span className={cn('shrink-0 pt-0.5 text-xs font-medium', eventStartsSoon(event, now) ? 'text-warning' : 'text-ink')}>
            {countdownText(event, now)}
          </span>
        )}
      </button>
    </li>
  )
}
