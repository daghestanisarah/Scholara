import { CalendarCheck } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { eventsBetween, groupByMonth, sortEvents, upcomingEvents } from '@/lib/academicCalendar'
import { formatDateWith } from '@/lib/dates'
import type { AcademicEvent, Course } from '@/types'
import { EventListItem } from './EventListItem'

interface ListProps {
  events: AcademicEvent[]
  courses: Map<string, Course>
  weekOne: Date | null
  now: Date
  onOpen: (event: AcademicEvent) => void
}

const COMING_UP_COUNT = 5

/** The next dates (running or ahead), with a countdown. */
export function ComingUpList({ events, courses, weekOne, now, onOpen }: ListProps) {
  const next = upcomingEvents(events, now).slice(0, COMING_UP_COUNT)
  return (
    <Card padding="sm">
      <h2 id="calendar-coming-up" className="px-2 pb-1 text-h3 text-ink">
        Coming up
      </h2>
      {next.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="Nothing coming up" description="Every date in your calendar has passed." className="py-6" />
      ) : (
        <ul>
          {next.map((event) => (
            <EventListItem
              key={event.id}
              event={event}
              course={event.courseId ? courses.get(event.courseId) : undefined}
              weekOne={weekOne}
              now={now}
              showCountdown
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Every date, grouped by the month it starts in. */
export function AllDatesList({ events, courses, weekOne, now, onOpen }: ListProps) {
  return (
    <Card padding="sm">
      <h2 id="calendar-all-dates" className="px-2 pb-1 text-h3 text-ink">
        All dates
      </h2>
      {groupByMonth(events).map((group) => (
        <section key={group.key} aria-label={group.label} className="mt-2">
          <h3 className="px-2 text-xs font-medium text-ink-muted">{group.label}</h3>
          <ul>
            {group.events.map((event) => (
              <EventListItem
                key={event.id}
                event={event}
                course={event.courseId ? courses.get(event.courseId) : undefined}
                weekOne={weekOne}
                now={now}
                onOpen={onOpen}
              />
            ))}
          </ul>
        </section>
      ))}
    </Card>
  )
}

/** The dates on one day (a day tapped on the phone grid, or "+N more"). */
export function DayDatesList({ day, events, courses, weekOne, now, onOpen, onClose }: ListProps & { day: Date; onClose: () => void }) {
  const dayEvents = sortEvents(eventsBetween(events, day, day))
  const label = `On ${formatDateWith(day, { day: 'numeric', month: 'long' })}`
  return (
    <Card padding="sm">
      <CardHeader
        title={<span className="px-2">{label}</span>}
        action={
          <button type="button" onClick={onClose} className="rounded-control px-2 py-1 text-xs font-medium text-ink-muted hover:bg-canvas hover:text-ink">
            Close
          </button>
        }
        className="mb-1"
      />
      {dayEvents.length === 0 ? (
        <p className="px-2 py-2 text-sm text-ink-muted">No dates on this day.</p>
      ) : (
        <ul>
          {dayEvents.map((event) => (
            <EventListItem
              key={event.id}
              event={event}
              course={event.courseId ? courses.get(event.courseId) : undefined}
              weekOne={weekOne}
              now={now}
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}
    </Card>
  )
}
