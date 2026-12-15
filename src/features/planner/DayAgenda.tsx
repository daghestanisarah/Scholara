import { CalendarDays, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, ListTodo, Plus, Repeat, TriangleAlert } from 'lucide-react'
import { repeatsText } from '@/lib/sessionSeries'
import { EVENT_LOOK_CLASS, eventLook } from '@/components/calendar/eventStyle'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { pluralize } from '@/lib/academics'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatDuration, formatTime, isSameDay } from '@/lib/dates'
import { ACADEMIC_CATEGORY_ICON, eventDateText, eventLabel } from '@/lib/academicCalendar'
import { CLASS_TYPE_LABEL, type ClassSpan } from '@/lib/timetable'
import type { AcademicEvent, Course, ID, StudySession, SuggestedSession } from '@/types'
import type { AgendaDay } from './plannerSelectors'
import { durationMinutes, formatWeekRange, overlapLabel } from './plannerTime'
import { SuggestionItem } from './PlanReviewPanel'
import { ShowClassesToggle } from './ShowClassesToggle'

interface DayAgendaProps {
  weekStart: Date
  isCurrentWeek: boolean
  days: AgendaDay[]
  selectedDay: Date
  onSelectDay: (day: Date) => void
  /** The selected day's sessions, in time order. */
  sessions: StudySession[]
  courses: Map<ID, Course>
  overlapIds: Set<ID>
  classOverlapIds: Set<ID>
  /** The semester calendar's dates on the selected day (D-039). */
  dayEvents: AcademicEvent[]
  weekOne: Date | null
  onEventOpen: (event: AcademicEvent) => void
  /** The selected day's classes (empty while classes are hidden). */
  dayClasses: ClassSpan[]
  showClasses: boolean
  onShowClassesChange: (show: boolean) => void
  onPreviousWeek: () => void
  onNextWeek: () => void
  onToday: () => void
  onSessionOpen: (session: StudySession) => void
  /** Add a session on the selected day. */
  onAdd: (day: Date) => void
  toScheduleCount: number
  onShowToSchedule: () => void
  /** The selected day's "Plan for me" suggestions still to review (D-043). */
  suggestions: SuggestedSession[]
  onAcceptSuggestion: (suggestion: SuggestedSession) => void
  onSkipSuggestion: (suggestion: SuggestedSession) => void
}

/**
 * The planner on phones (below `md`): pick a day from the week, see its sessions as cards.
 * Tap a card for its details. No drag and drop here; the week grid takes over from `md`.
 */
export function DayAgenda({
  weekStart,
  isCurrentWeek,
  days,
  selectedDay,
  onSelectDay,
  sessions,
  courses,
  overlapIds,
  classOverlapIds,
  dayEvents,
  weekOne,
  onEventOpen,
  dayClasses,
  showClasses,
  onShowClassesChange,
  onPreviousWeek,
  onNextWeek,
  onToday,
  onSessionOpen,
  onAdd,
  toScheduleCount,
  onShowToSchedule,
  suggestions,
  onAcceptSuggestion,
  onSkipSuggestion,
}: DayAgendaProps) {
  const dayName = selectedDay.toLocaleDateString('en-GB', { weekday: 'long' })
  const dayHeading = selectedDay.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <Card padding="none" className="overflow-hidden">
      {/* Toolbar: same week controls as the week grid */}
      <div className="flex flex-col gap-3 border-b border-line p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" icon={ChevronLeft} aria-label="Previous week" onClick={onPreviousWeek} />
          <Button variant="secondary" size="sm" onClick={onToday} aria-pressed={isCurrentWeek}>
            Today
          </Button>
          <Button variant="secondary" size="sm" icon={ChevronRight} aria-label="Next week" onClick={onNextWeek} />
          <h2 className="ml-1 text-h3 text-ink" aria-live="polite">
            {formatWeekRange(weekStart)}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon={ListTodo} onClick={onShowToSchedule}>
            To schedule · {toScheduleCount}
          </Button>
          <ShowClassesToggle pressed={showClasses} onChange={onShowClassesChange} />
        </div>
      </div>

      {/* Day chips */}
      <div role="group" aria-label="Day" className="grid grid-cols-7 gap-1 border-b border-line p-2">
        {days.map((day) => {
          const selected = isSameDay(day.date, selectedDay)
          const label = [
            day.date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
            day.isToday ? 'today' : null,
            day.sessionCount === 0 ? 'no sessions' : pluralize(day.sessionCount, 'session'),
          ]
            .filter(Boolean)
            .join(', ')
          return (
            <button
              key={day.date.toISOString()}
              type="button"
              aria-pressed={selected}
              aria-label={label}
              onClick={() => onSelectDay(day.date)}
              className={cn(
                'flex min-w-0 flex-col items-center gap-0.5 rounded-control py-1.5 transition-colors',
                selected ? 'bg-primary-50 ring-1 ring-primary-200 ring-inset' : 'hover:bg-canvas',
              )}
            >
              <span
                aria-hidden="true"
                className={cn('text-xs font-medium', selected || day.isToday ? 'text-primary-700' : 'text-ink-muted')}
              >
                {day.date.toLocaleDateString('en-GB', { weekday: 'narrow' })}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums',
                  day.isToday ? 'bg-primary-fill text-white' : 'text-ink',
                )}
              >
                {day.date.getDate()}
              </span>
              {/* Always takes its space, so chips with and without sessions line up */}
              <span
                aria-hidden="true"
                className={cn('size-1.5 rounded-full', day.sessionCount > 0 ? 'bg-ink-muted' : 'bg-transparent')}
              />
            </button>
          )
        })}
      </div>

      {/* Selected day */}
      <div className="p-4">
        <h3 className="text-sm font-medium text-ink" aria-live="polite">
          {dayHeading}
          <span className="font-normal text-ink-muted">
            {' · '}
            {sessions.length === 0 ? 'nothing planned' : pluralize(sessions.length, 'session')}
            {suggestions.length > 0 && `, ${suggestions.length} suggested`}
          </span>
        </h3>

        {dayEvents.length > 0 && (
          <ul className="mt-3 space-y-1.5" aria-label="Important dates">
            {dayEvents.map((event) => {
              const Icon = ACADEMIC_CATEGORY_ICON[event.category]
              return (
                <li key={event.id}>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={eventLabel(event, weekOne)}
                    onClick={() => onEventOpen(event)}
                    className={cn('flex min-h-11 w-full items-center gap-2 rounded-control px-3 py-1.5 text-left text-sm', EVENT_LOOK_CLASS[eventLook(event)])}
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{event.title}</span>
                      <span className="block truncate text-xs opacity-80">{eventDateText(event, weekOne)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {dayClasses.length > 0 && (
          <div className="mt-3">
            <p className="text-xs font-medium text-ink-muted">Classes</p>
            <ul className="mt-1 space-y-1">
              {dayClasses.map((span) => {
                const course = courses.get(span.courseId)
                return (
                  <li key={span.key} className="flex items-center gap-2 text-sm text-ink-muted">
                    <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', course ? COURSE_ACCENT[course.color].line : 'bg-line-strong')} />
                    <span className="min-w-0 truncate">
                      <span className="tabular-nums">
                        {formatTime(span.start)}–{formatTime(span.end)}
                      </span>{' '}
                      · {course?.code ?? 'Class'} {CLASS_TYPE_LABEL[span.meeting.type]}
                      {span.meeting.location && ` · ${span.meeting.location}`}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {sessions.length === 0 && suggestions.length === 0 ? (
          <>
            <EmptyState
              icon={CalendarDays}
              title={`A free ${dayName}`}
              description="Plan a study session for this day, or leave it free."
              className="pb-4"
            />
            <div className="flex justify-center">
              <Button variant="secondary" size="sm" icon={Plus} onClick={() => onAdd(selectedDay)}>
                Add session
              </Button>
            </div>
          </>
        ) : (
          sessions.length > 0 && (
          <ul className="mt-3 space-y-2">
            {sessions.map((session) => (
              <li key={session.id}>
                <AgendaSessionCard
                  session={session}
                  course={courses.get(session.courseId)}
                  overlap={overlapLabel(overlapIds.has(session.id), classOverlapIds.has(session.id))}
                  onOpen={onSessionOpen}
                />
              </li>
            ))}
          </ul>
          )
        )}

        {suggestions.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-medium text-ink-muted">Suggested by Scholara</p>
            <ul className="mt-1 space-y-2">
              {suggestions.map((suggestion) => (
                <li key={suggestion.id}>
                  <SuggestionItem
                    suggestion={suggestion}
                    code={courses.get(suggestion.courseId)?.code ?? 'Course'}
                    onAccept={onAcceptSuggestion}
                    onSkip={onSkipSuggestion}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Card>
  )
}

const STATUS_TEXT: Record<StudySession['status'], string> = {
  planned: 'Planned',
  completed: 'Completed',
  missed: 'Missed',
}

interface AgendaSessionCardProps {
  session: StudySession
  course: Course | undefined
  overlap: string | null
  onOpen: (session: StudySession) => void
}

/** One session in the agenda. Colours follow the budget: green = completed, amber = missed or overlapping. */
function AgendaSessionCard({ session, course, overlap, onOpen }: AgendaSessionCardProps) {
  const accent = course ? COURSE_ACCENT[course.color] : null
  const code = course?.code ?? 'Course'
  const timeText = `${formatTime(session.start)}–${formatTime(session.end)}`
  const completed = session.status === 'completed'
  const missed = session.status === 'missed'
  const label = [
    `${code}: ${session.title}`,
    `${timeText} (${formatDuration(durationMinutes(session))})`,
    STATUS_TEXT[session.status],
    session.repeat && repeatsText(session.repeat.rule),
    overlap,
  ]
    .filter(Boolean)
    .join('. ')

  return (
    <button
      type="button"
      aria-label={label}
      aria-haspopup="dialog"
      onClick={() => onOpen(session)}
      className="flex w-full gap-3 rounded-control border border-line bg-surface p-3 text-left transition-colors hover:bg-canvas"
    >
      <span
        aria-hidden="true"
        className={cn('w-1 shrink-0 rounded-full', accent?.line ?? 'bg-line-strong', completed && 'opacity-50')}
      />
      <span aria-hidden="true" className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-xs text-ink-muted tabular-nums">
          {timeText} · {formatDuration(durationMinutes(session))}
          {session.repeat && <Repeat className="size-3.5 shrink-0" />}
        </span>
        <span className="mt-0.5 flex items-baseline gap-1.5">
          <span className="shrink-0 text-xs font-semibold text-ink">{code}</span>
          <span className={cn('truncate text-sm font-medium', completed ? 'text-ink-muted' : 'text-ink')}>
            {session.title}
          </span>
        </span>
        {(completed || missed || overlap) && (
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {completed && (
              <span className="flex items-center gap-1 text-success">
                <CircleCheck className="size-3.5" /> Completed
              </span>
            )}
            {missed && (
              <span className="flex items-center gap-1 text-warning">
                <CircleAlert className="size-3.5" /> Missed
              </span>
            )}
            {overlap && (
              <span className="flex items-center gap-1 text-warning">
                <TriangleAlert className="size-3.5" /> {overlap}
              </span>
            )}
          </span>
        )}
      </span>
    </button>
  )
}
