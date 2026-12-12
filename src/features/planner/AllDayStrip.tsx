import { EventBand } from '@/components/calendar/EventBand'
import { eventLabel, layoutBands } from '@/lib/academicCalendar'
import type { AcademicEvent, Course, ID } from '@/types'

interface AllDayStripProps {
  days: Date[]
  /** The semester calendar's dates that touch this week. */
  events: AcademicEvent[]
  courses: Map<ID, Course>
  weekOne: Date | null
  onOpen: (event: AcademicEvent) => void
}

/** The week's important dates (exam periods, holidays, deadlines) as bands above the time grid (D-039). */
export function AllDayStrip({ days, events, courses, weekOne, onOpen }: AllDayStripProps) {
  const bands = layoutBands(events, days)
  if (bands.length === 0) return null
  return (
    <div className="flex border-b border-line" role="group" aria-label="Important dates this week">
      <div className="flex w-14 shrink-0 items-start justify-end px-2 py-1.5 text-right text-xs leading-4 text-ink-muted">
        Dates
      </div>
      <div className="grid flex-1 grid-cols-7 gap-y-1 py-1">
        {bands.map((band) => (
          <div
            key={band.event.id}
            className="flex min-w-0 px-0.5"
            style={{ gridColumn: `${band.startColumn + 1} / ${band.endColumn + 2}`, gridRow: band.lane + 1 }}
          >
            <EventBand
              event={band.event}
              label={eventLabel(band.event, weekOne)}
              course={band.event.courseId ? courses.get(band.event.courseId) : undefined}
              continuesBefore={band.continuesBefore}
              continuesAfter={band.continuesAfter}
              onOpen={onOpen}
              className="w-full"
            />
          </div>
        ))}
      </div>
    </div>
  )
}
