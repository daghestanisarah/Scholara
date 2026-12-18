import { useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { EventBand } from '@/components/calendar/EventBand'
import { EVENT_DOT_CLASS, eventLook } from '@/components/calendar/eventStyle'
import { Button } from '@/components/ui/Button'
import { eventLabel, eventsBetween, layoutBands, monthWeeks, sortEvents, toDateOnly } from '@/lib/academicCalendar'
import { cn } from '@/lib/cn'
import { dateAt, dayParts, formatDateWith, formatDayOfMonth, isSameDay } from '@/lib/dates'
import { WEEKDAY_LABEL } from '@/lib/studyTimes'
import { orderedWeekdays } from '@/lib/weekStart'
import type { AcademicEvent, Course } from '@/types'

/** Lanes of bands a week row shows; more dates on a day become "+N more". */
const MAX_LANES = 3

interface MonthGridProps {
  year: number
  monthIndex: number
  events: AcademicEvent[]
  courses: Map<string, Course>
  weekOne: Date | null
  now: Date
  /** Phones: the day whose dates are listed under the grid. */
  selectedDay: Date | null
  onSelectDay: (day: Date) => void
  onOpen: (event: AcademicEvent) => void
  onMonthChange: (year: number, monthIndex: number) => void
}

/**
 * The month view of the Semester calendar (D-037). From `sm`: week rows with the dates as bands
 * across their days (at most 3 lanes, then "+N more"). Phones: a compact grid with dots; a day with
 * dates is a button that lists them under the grid.
 */
export function MonthGrid({
  year,
  monthIndex,
  events,
  courses,
  weekOne,
  now,
  selectedDay,
  onSelectDay,
  onOpen,
  onMonthChange,
}: MonthGridProps) {
  const weeks = useMemo(() => monthWeeks(year, monthIndex), [year, monthIndex])
  const monthLabel = formatDateWith(dateAt(year, monthIndex, 1), { month: 'long', year: 'numeric' })
  const today = dayParts(now)
  const isCurrentMonth = today.year === year && today.monthIndex === monthIndex
  const step = (delta: number) => {
    const target = dayParts(dateAt(year, monthIndex + delta, 1))
    onMonthChange(target.year, target.monthIndex)
  }

  return (
    <section aria-labelledby="calendar-month-heading">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3 sm:px-5">
        <h2 id="calendar-month-heading" className="mr-auto text-h3 text-ink" aria-live="polite">
          {monthLabel}
        </h2>
        <Button variant="secondary" size="sm" onClick={() => onMonthChange(today.year, today.monthIndex)} disabled={isCurrentMonth}>
          Today
        </Button>
        <Button variant="ghost" size="sm" icon={ChevronLeft} aria-label="Previous month" onClick={() => step(-1)} />
        <Button variant="ghost" size="sm" icon={ChevronRight} aria-label="Next month" onClick={() => step(1)} />
      </div>

      <div aria-hidden="true" className="grid grid-cols-7 border-b border-line text-center text-xs font-medium text-ink-muted">
        {orderedWeekdays().map((day) => (
          <span key={day} className="py-2">
            {WEEKDAY_LABEL[day].short}
          </span>
        ))}
      </div>

      {/* From sm: bands */}
      <div className="hidden sm:block">
        {weeks.map((days, rowIndex) => (
          <WeekRow
            key={toDateOnly(days[0])}
            days={days}
            firstRow={rowIndex === 0}
            monthIndex={monthIndex}
            events={events}
            courses={courses}
            weekOne={weekOne}
            now={now}
            onOpen={onOpen}
            onSelectDay={onSelectDay}
          />
        ))}
      </div>

      {/* Phones: dots */}
      <div className="grid grid-cols-7 sm:hidden">
        {weeks.flat().map((day) => {
          const dayEvents = sortEvents(eventsBetween(events, day, day))
          const inMonth = dayParts(day).monthIndex === monthIndex
          const today = isSameDay(day, now)
          const selected = selectedDay !== null && isSameDay(day, selectedDay)
          const content = (
            <>
              <span
                className={cn(
                  'flex size-7 items-center justify-center rounded-full text-sm tabular-nums',
                  today ? 'bg-primary-fill font-semibold text-white' : inMonth ? 'text-ink' : 'text-ink-muted',
                )}
              >
                {formatDayOfMonth(day)}
              </span>
              <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                {dayEvents.slice(0, 3).map((event) => (
                  <span key={event.id} className={cn('size-1.5 rounded-full', EVENT_DOT_CLASS[eventLook(event)])} />
                ))}
              </span>
            </>
          )
          const dayName = formatDateWith(day, { weekday: 'long', day: 'numeric', month: 'long' })
          return dayEvents.length > 0 ? (
            <button
              key={toDateOnly(day)}
              type="button"
              onClick={() => onSelectDay(day)}
              aria-pressed={selected}
              aria-label={`${dayName}, ${dayEvents.length} ${dayEvents.length === 1 ? 'date' : 'dates'}`}
              className={cn(
                'flex min-h-11 flex-col items-center justify-center gap-0.5 border-b border-line py-1',
                selected ? 'bg-primary-50' : 'hover:bg-canvas',
                !inMonth && 'bg-canvas/60',
              )}
            >
              {content}
            </button>
          ) : (
            <div
              key={toDateOnly(day)}
              aria-label={today ? `${dayName} (today)` : undefined}
              className={cn('flex min-h-11 flex-col items-center justify-center gap-0.5 border-b border-line py-1', !inMonth && 'bg-canvas/60')}
            >
              {content}
            </div>
          )
        })}
      </div>
    </section>
  )
}

interface WeekRowProps {
  days: Date[]
  firstRow: boolean
  monthIndex: number
  events: AcademicEvent[]
  courses: Map<string, Course>
  weekOne: Date | null
  now: Date
  onOpen: (event: AcademicEvent) => void
  onSelectDay: (day: Date) => void
}

function WeekRow({ days, firstRow, monthIndex, events, courses, weekOne, now, onOpen, onSelectDay }: WeekRowProps) {
  const bands = layoutBands(events, days)
  const shown = bands.filter((band) => band.lane < MAX_LANES)
  // Dates per day that didn't fit in the lanes
  const hiddenPerDay = days.map((_, column) =>
    bands.filter((band) => band.lane >= MAX_LANES && band.startColumn <= column && band.endColumn >= column).length,
  )

  return (
    <div className="relative grid grid-cols-7 border-b border-line last:border-b-0">
      {days.map((day, column) => {
        const inMonth = dayParts(day).monthIndex === monthIndex
        const today = isSameDay(day, now)
        const hidden = hiddenPerDay[column]
        return (
          <div
            key={toDateOnly(day)}
            className={cn('flex min-h-34 flex-col border-line p-1.5', column > 0 && 'border-l', !inMonth && 'bg-canvas/60')}
          >
            <span
              className={cn(
                'flex size-6 items-center justify-center self-start rounded-full text-xs tabular-nums',
                today ? 'bg-primary-fill font-semibold text-white' : inMonth ? 'text-ink' : 'text-ink-muted',
              )}
            >
              <span className="sr-only">{today ? 'Today, ' : ''}</span>
              {formatDayOfMonth(day)}
            </span>
            {hidden > 0 && (
              <button
                type="button"
                onClick={() => onSelectDay(day)}
                className="mt-auto self-start rounded-control px-1 text-xs font-medium text-ink-muted hover:bg-canvas hover:text-ink"
                aria-label={`${hidden} more on ${formatDateWith(day, { day: 'numeric', month: 'long' })}`}
              >
                +{hidden} more
              </button>
            )}
          </div>
        )
      })}

      <div className="pointer-events-none absolute inset-x-0 top-8.5 grid grid-cols-7 gap-y-1 px-1">
        {shown.map((band) => (
          <div
            key={band.event.id}
            className="pointer-events-auto flex min-w-0 px-0.5"
            style={{ gridColumn: `${band.startColumn + 1} / ${band.endColumn + 2}`, gridRow: band.lane + 1 }}
          >
            <EventBand
              event={band.event}
              label={eventLabel(band.event, weekOne)}
              course={band.event.courseId ? courses.get(band.event.courseId) : undefined}
              continuesBefore={band.continuesBefore}
              continuesAfter={band.continuesAfter}
              continuation={band.continuesBefore && !firstRow}
              onOpen={onOpen}
              className="w-full"
            />
          </div>
        ))}
      </div>
    </div>
  )
}
