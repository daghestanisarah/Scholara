import type { MouseEvent, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react'
import { ChevronLeft, ChevronRight, Info, ListTodo, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { pluralize } from '@/lib/academics'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatDateWith, formatDayOfMonth, formatDuration, formatTimeRange, formatWeekday, isSameDay } from '@/lib/dates'
import { noClassesEvent, classText, type ClassSpan } from '@/lib/timetable'
import type { AcademicEvent, ID, StudySession, SuggestedSession } from '@/types'
import type { CourseLookup } from '@/lib/courses'
import { AllDayStrip } from './AllDayStrip'
import { CalendarBlock } from './CalendarBlock'
import { ClassBlock } from './ClassBlock'
import { canDragSession } from './plannerSelectors'
import { ShowClassesToggle } from './ShowClassesToggle'
import { SuggestionBlock } from './SuggestionBlock'
import {
  atMinutes,
  blockPosition,
  dayIndexInWeek,
  durationMinutes,
  formatHour,
  formatWeekRange,
  HOUR_HEIGHT_PX,
  layoutLanes,
  minutesAtOffset,
  overlapLabel,
  minutesOfDay,
  rangeHours,
  type HourRange,
} from './plannerTime'
import type { DragState } from './useCalendarDrag'

interface WeekCalendarProps {
  weekStart: Date
  days: Date[]
  /** Sessions that start in this week. */
  sessions: StudySession[]
  courses: CourseLookup
  /** Sessions that overlap another session. */
  overlapIds: Set<ID>
  /** Sessions that overlap a class (counted even while classes are hidden, D-039). */
  classOverlapIds: Set<ID>
  /** The semester calendar's dates touching this week (all-day strip, no-class hatching). */
  events: AcademicEvent[]
  weekOne: Date | null
  onEventOpen: (event: AcademicEvent) => void
  /** This week's classes; drawn only while `showClasses` is on. */
  classes: ClassSpan[]
  showClasses: boolean
  onShowClassesChange: (show: boolean) => void
  now: Date
  range: HourRange
  onRangeChange: (range: HourRange) => void
  onPreviousWeek: () => void
  onNextWeek: () => void
  onToday: () => void
  gridRef: RefObject<HTMLDivElement | null>
  drag: DragState | null
  onSessionOpen: (session: StudySession) => void
  onMoveStart: (event: ReactPointerEvent, session: StudySession) => void
  onResizeStart: (event: ReactPointerEvent, session: StudySession) => void
  /** Click on an empty slot: day + minutes since midnight (rounded down to 30 min). */
  onSlotClick: (day: Date, startMinutes: number) => void
  /** Number of unscheduled items, for the "To schedule" shortcut on smaller screens. */
  toScheduleCount: number
  onShowToSchedule: () => void
  /** "Plan for me" suggestions in this week still to review (D-043), drawn as ghost blocks. */
  suggestions: SuggestedSession[]
  onSuggestionOpen: (suggestion: SuggestedSession) => void
}

const SLOT_CLICK_STEP = 30

/** The weekly calendar: toolbar (week navigation, visible hours), day headers and the time grid. */
export function WeekCalendar({
  weekStart,
  days,
  sessions,
  courses,
  overlapIds,
  classOverlapIds,
  events,
  weekOne,
  onEventOpen,
  classes,
  showClasses,
  onShowClassesChange,
  now,
  range,
  onRangeChange,
  onPreviousWeek,
  onNextWeek,
  onToday,
  gridRef,
  drag,
  onSessionOpen,
  onMoveStart,
  onResizeStart,
  onSlotClick,
  toScheduleCount,
  onShowToSchedule,
  suggestions,
  onSuggestionOpen,
}: WeekCalendarProps) {
  const hours = Array.from({ length: rangeHours(range) }, (_, index) => range.startHour + index)
  const gridHeight = rangeHours(range) * HOUR_HEIGHT_PX
  const isCurrentWeek = dayIndexInWeek(now, weekStart) !== -1
  const hiddenCount = sessions.filter(
    (session) => !blockPosition(minutesOfDay(session.start), durationMinutes(session), range),
  ).length
  const hiddenSuggestionCount = suggestions.filter(
    (suggestion) => !blockPosition(minutesOfDay(suggestion.start), durationMinutes(suggestion), range),
  ).length
  const overlapCount = sessions.filter((session) => overlapIds.has(session.id)).length
  const classOverlapCount = sessions.filter((session) => classOverlapIds.has(session.id)).length

  const draggedId = drag && drag.source.kind !== 'item' ? drag.source.session.id : null

  const handleColumnClick = (event: MouseEvent<HTMLDivElement>, day: Date) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const minutes = minutesAtOffset(event.clientY - rect.top, range)
    const start = Math.floor(minutes / SLOT_CLICK_STEP) * SLOT_CLICK_STEP
    onSlotClick(day, Math.min(start, range.endHour * 60 - SLOT_CLICK_STEP))
  }

  return (
    <Card padding="none" className="overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-line p-4 xl:flex-row xl:items-center xl:justify-between">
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

        <div className="flex flex-wrap items-end gap-2">
          <ShowClassesToggle pressed={showClasses} onChange={onShowClassesChange} />
          <span className="dock:hidden">
            <Button variant="secondary" size="sm" icon={ListTodo} onClick={onShowToSchedule}>
              To schedule · {toScheduleCount}
            </Button>
          </span>
          <HourRangePicker range={range} onChange={onRangeChange} />
        </div>
      </div>

      {(overlapCount > 0 || classOverlapCount > 0 || hiddenCount > 0 || hiddenSuggestionCount > 0) && (
        <div className="space-y-2 border-b border-line px-4 py-3">
          {overlapCount > 0 && (
            <Notice>
              {pluralize(overlapCount, 'session')} this week overlap. Open one to change its time, or drag it to a free
              slot.
            </Notice>
          )}
          {classOverlapCount > 0 && (
            <Notice>
              {pluralize(classOverlapCount, 'session')} this week {classOverlapCount === 1 ? 'overlaps' : 'overlap'} a class.
              {showClasses ? ' Open one to change its time, or drag it to a free slot.' : ' Turn on Show classes to see them.'}
            </Notice>
          )}
          {(hiddenCount > 0 || hiddenSuggestionCount > 0) && (
            <Notice tone="info">
              {[hiddenCount > 0 && pluralize(hiddenCount, 'session'), hiddenSuggestionCount > 0 && pluralize(hiddenSuggestionCount, 'suggestion')]
                .filter(Boolean)
                .join(' and ')}{' '}
              this week {hiddenCount + hiddenSuggestionCount === 1 ? 'is' : 'are'} outside the visible hours.{' '}
              <button
                type="button"
                onClick={() => onRangeChange({ startHour: 0, endHour: 24 })}
                className="font-medium underline underline-offset-2 hover:no-underline"
              >
                Show all hours
              </button>
            </Notice>
          )}
        </div>
      )}

      {/* Calendar: scrolls sideways inside the card if a day column would get narrower than 72px
          (min width = 56px time gutter + 7 × 72px). `relative` keeps absolutely positioned
          children (e.g. the sr-only "(today)") inside the scroller, so they can't widen the page. */}
      <div className="relative overflow-x-auto">
        <div className="min-w-140">
          {/* Day headers */}
          <div className="flex border-b border-line">
            <div className="w-14 shrink-0" />
            <div className="grid flex-1 grid-cols-7">
              {days.map((day) => {
                const today = isSameDay(day, now)
                return (
                  <div
                    key={day.toISOString()}
                    className={cn('border-l border-line px-1 py-2 text-center', today && 'bg-primary-50')}
                  >
                    <p className={cn('text-xs font-medium', today ? 'text-primary-700' : 'text-ink-muted')}>
                      {formatWeekday(day)}
                      {today && <span className="sr-only"> (today)</span>}
                    </p>
                    <p
                      className={cn(
                        'mx-auto mt-0.5 flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums',
                        today ? 'bg-primary-fill text-white' : 'text-ink',
                      )}
                    >
                      {formatDayOfMonth(day)}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>

          <AllDayStrip days={days} events={events} courses={courses} weekOne={weekOne} onOpen={onEventOpen} />

          {/* Time grid */}
          <div className="flex">
            <div className="relative w-14 shrink-0" style={{ height: gridHeight }} aria-hidden="true">
              {hours.map((hour, index) => (
                <span
                  key={hour}
                  className="absolute right-2 -translate-y-1/2 text-xs text-ink-muted tabular-nums"
                  style={{ top: index * HOUR_HEIGHT_PX }}
                >
                  {index === 0 ? '' : formatHour(hour)}
                </span>
              ))}
            </div>

            <div ref={gridRef} className="relative grid flex-1 grid-cols-7" style={{ height: gridHeight }}>
              {days.map((day, dayIndex) => {
                const daySessions = sessions.filter((session) => isSameDay(session.start, day))
                const lanes = layoutLanes(daySessions)
                const today = isSameDay(day, now)
                const pastHeight = pastShadeHeight(day, now, range)
                const preview = drag?.target?.dayIndex === dayIndex ? drag.target : null
                const noClasses = noClassesEvent(events, day)
                const dayClasses = showClasses ? classes.filter((span) => isSameDay(span.start, day)) : []

                return (
                  <div
                    key={day.toISOString()}
                    onClick={(event) => handleColumnClick(event, day)}
                    className={cn('relative cursor-pointer border-l border-line', today && 'bg-primary-50/40')}
                  >
                    {noClasses && <div aria-hidden="true" data-no-classes className="pointer-events-none absolute inset-0 bg-hatch" />}
                    {dayClasses.length > 0 && (
                      <span className="sr-only">
                        Classes on {formatDateWith(day, { weekday: 'long' })}:{' '}
                        {dayClasses.map((span) => classText(span, courses.get(span.courseId)?.code ?? 'Class')).join('; ')}
                      </span>
                    )}

                    {pastHeight > 0 && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 bg-canvas/80"
                        style={{ height: pastHeight }}
                      />
                    )}

                    {/* Hour lines (inside each column so they stay visible over the tints) */}
                    {hours.map((hour, index) => (
                      <div
                        key={hour}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 border-t border-line"
                        style={{ top: index * HOUR_HEIGHT_PX }}
                      />
                    ))}

                    {dayClasses.map((span) => {
                      const position = blockPosition(minutesOfDay(span.start), (span.end.getTime() - span.start.getTime()) / 60_000, range)
                      return position ? (
                        <ClassBlock key={span.key} span={span} course={courses.get(span.courseId)} position={position} />
                      ) : null
                    })}

                    {daySessions.map((session) => {
                      const minutes = durationMinutes(session)
                      const position = blockPosition(minutesOfDay(session.start), minutes, range)
                      if (!position) return null
                      return (
                        <CalendarBlock
                          key={session.id}
                          session={session}
                          course={courses.get(session.courseId)}
                          position={position}
                          lane={lanes.get(session.id) ?? { index: 0, count: 1 }}
                          minutes={minutes}
                          overlap={overlapLabel(overlapIds.has(session.id), classOverlapIds.has(session.id))}
                          draggable={canDragSession(session)}
                          dimmed={session.id === draggedId}
                          onOpen={onSessionOpen}
                          onMoveStart={onMoveStart}
                          onResizeStart={onResizeStart}
                        />
                      )
                    })}

                    {suggestions
                      .filter((suggestion) => isSameDay(suggestion.start, day))
                      .map((suggestion) => {
                        const position = blockPosition(minutesOfDay(suggestion.start), durationMinutes(suggestion), range)
                        return position ? (
                          <SuggestionBlock
                            key={suggestion.id}
                            suggestion={suggestion}
                            course={courses.get(suggestion.courseId)}
                            position={position}
                            onOpen={onSuggestionOpen}
                          />
                        ) : null
                      })}

                    {today && <NowLine now={now} range={range} />}

                    {preview && drag && (
                      <DropPreview
                        day={day}
                        startMinutes={preview.startMinutes}
                        minutes={preview.minutes}
                        valid={preview.valid}
                        range={range}
                        courseLine={dragCourseLine(drag, courses)}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}

/** Height (px) of the part of a day column that is already in the past. */
function pastShadeHeight(day: Date, now: Date, range: HourRange): number {
  const dayStart = atMinutes(day, 0)
  if (dayStart > now) return 0
  const minutes = isSameDay(day, now) ? minutesOfDay(now) : 24 * 60
  const visible = Math.min(Math.max(minutes - range.startHour * 60, 0), rangeHours(range) * 60)
  return (visible / 60) * HOUR_HEIGHT_PX
}

function dragCourseLine(drag: DragState, courses: CourseLookup): string {
  const courseId = drag.source.kind === 'item' ? drag.source.item.courseId : drag.source.session.courseId
  const course = courses.get(courseId)
  return course ? COURSE_ACCENT[course.color].line : 'bg-primary-500'
}

function NowLine({ now, range }: { now: Date; range: HourRange }) {
  const position = blockPosition(minutesOfDay(now), 0.001, range)
  if (!position) return null
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10" style={{ top: position.top }}>
      <div className="relative h-0.5 bg-primary-500">
        <span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-primary-500" />
      </div>
    </div>
  )
}

interface DropPreviewProps {
  day: Date
  startMinutes: number
  minutes: number
  valid: boolean
  range: HourRange
  courseLine: string
}

/** Dashed outline showing where the block will land (red when it can't go there). */
function DropPreview({ day, startMinutes, minutes, valid, range, courseLine }: DropPreviewProps) {
  const position = blockPosition(startMinutes, minutes, range)
  if (!position) return null
  const start = atMinutes(day, startMinutes)
  const end = atMinutes(day, startMinutes + minutes)
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0.5 z-20"
      style={{ top: position.top, height: position.height }}
    >
      <div
        className={cn(
          'flex h-full overflow-hidden rounded-control border-2 border-dashed text-xs leading-4 shadow-raised',
          valid ? 'border-primary-500 bg-surface/90' : 'border-danger bg-danger-soft/90',
        )}
      >
        <span className={cn('w-1 shrink-0', valid ? courseLine : 'bg-danger')} />
        <span className="min-w-0 flex-1 px-1.5 py-0.5">
          <span className={cn('block truncate font-semibold tabular-nums', valid ? 'text-primary-700' : 'text-danger')}>
            {formatTimeRange(start, end)}
          </span>
          <span className={cn('block truncate', valid ? 'text-ink-muted' : 'text-danger')}>
            {valid ? formatDuration(minutes) : 'Can’t start in the past'}
          </span>
        </span>
      </div>
    </div>
  )
}

/** Amber for overlaps (a conflict to fix); neutral for information, like sessions outside the visible hours. */
function Notice({ children, tone = 'warning' }: { children: ReactNode; tone?: 'warning' | 'info' }) {
  const Icon = tone === 'warning' ? TriangleAlert : Info
  return (
    <p
      role="status"
      className={cn(
        'flex items-start gap-2 rounded-control px-3 py-2 text-sm',
        tone === 'warning' ? 'bg-warning-soft text-warning' : 'bg-canvas text-ink-muted',
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  )
}

const START_HOURS = Array.from({ length: 24 }, (_, hour) => hour)
const END_HOURS = Array.from({ length: 24 }, (_, hour) => hour + 1)

/** Two compact selects for the visible hours (e.g. 07:00 – 22:00). */
function HourRangePicker({ range, onChange }: { range: HourRange; onChange: (range: HourRange) => void }) {
  return (
    <div role="group" aria-label="Visible hours" className="flex items-center gap-1.5">
      <Select
        aria-label="Show from"
        value={range.startHour}
        onChange={(event) => {
          const startHour = Number(event.target.value)
          onChange({ startHour, endHour: Math.max(range.endHour, startHour + 1) })
        }}
        className="w-24"
      >
        {START_HOURS.map((hour) => (
          <option key={hour} value={hour}>
            {formatHour(hour)}
          </option>
        ))}
      </Select>
      <span className="text-ink-muted" aria-hidden="true">
        –
      </span>
      <Select
        aria-label="Show until"
        value={range.endHour}
        onChange={(event) => {
          const endHour = Number(event.target.value)
          onChange({ startHour: Math.min(range.startHour, endHour - 1), endHour })
        }}
        className="w-24"
      >
        {END_HOURS.map((hour) => (
          <option key={hour} value={hour}>
            {formatHour(hour)}
          </option>
        ))}
      </Select>
    </div>
  )
}
