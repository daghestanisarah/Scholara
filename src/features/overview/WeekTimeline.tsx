import { Link } from 'react-router-dom'
import { GraduationCap } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { ACADEMIC_CATEGORY_ICON, shortEventLabel } from '@/lib/academicCalendar'
import { formatHours } from '@/lib/academics'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatDayOfMonth, formatWeekday, formatWeekdayDayMonth } from '@/lib/dates'
import { ROUTES } from '@/routes/paths'
import type { CourseLookup } from '@/lib/courses'
import type { AcademicEvent } from '@/types'
import type { TimelineDay, TimelineDeadline, WeekTimeline as WeekTimelineData } from './overviewSelectors'

/** Height of the bar area in px (Tailwind `h-12`). */
const BAR_AREA_PX = 48
/** Smallest visible bar, so a short session still shows. */
const MIN_BAR_PX = 4
/** Smallest visible fill when anything was done. */
const MIN_FILL_PX = 2
/** Deadline markers shown per day before "+N". */
const MAX_MARKERS = 2

interface WeekTimelineProps {
  timeline: WeekTimelineData
  courses: CourseLookup
  className?: string
}

/**
 * "This week" (D-033, D-036): the student's week (D-069) as 7 columns. Each bar's outline = the hours scheduled that day
 * (incl. missed), filled from the bottom up to the hours done; markers = deadlines and exams that day, then
 * semester calendar dates that start that day (D-037). Each day links to the Study Planner (which
 * opens on the current week). The visuals are hidden from screen readers; each link has a sentence.
 */
export function WeekTimeline({ timeline, courses, className }: WeekTimelineProps) {
  return (
    <Card className={className}>
      <CardHeader
        title="This week"
        description="Outline = planned · Filled = done"
        action={
          <span className="text-sm text-ink-muted tabular-nums">
            {formatHours(timeline.studiedHours)} of {formatHours(timeline.totalHours)} h studied
          </span>
        }
      />
      <ul className="grid grid-cols-7 gap-1 sm:gap-2">
        {timeline.days.map((day) => (
          <li key={day.date.toISOString()} className="min-w-0">
            <DayColumn day={day} maxHours={timeline.maxDayHours} courses={courses} />
          </li>
        ))}
      </ul>
    </Card>
  )
}

function DayColumn({ day, maxHours, courses }: { day: TimelineDay; maxHours: number; courses: CourseLookup }) {
  const weekday = formatWeekday(day.date)
  return (
    <Link
      to={ROUTES.PLANNER}
      aria-label={daySentence(day, courses)}
      className={cn(
        'relative flex h-full flex-col items-center rounded-control border px-0.5 py-1.5 transition-colors duration-150',
        day.isToday ? 'border-primary-200 bg-primary-50' : 'border-transparent hover:bg-canvas',
      )}
    >
      <span aria-hidden="true" className="flex w-full flex-col items-center">
        {/* Day name + date. Phones: two letters ("We") */}
        <span className={cn('text-xs font-medium', day.isToday ? 'text-primary-700' : 'text-ink-muted')}>
          <span className="sm:hidden">{weekday.slice(0, 2)}</span>
          <span className="hidden sm:inline">{weekday}</span>
        </span>
        <span
          className={cn('relative text-sm tabular-nums', day.isToday ? 'font-semibold text-primary-700' : 'text-ink')}
        >
          {formatDayOfMonth(day.date)}
          {/* Missed sessions: always just right of the date, whatever the column width
              (amber is allowed for missed by the colour budget) */}
          {day.missedCount > 0 && (
            <span className="absolute top-1/2 left-full ml-0.5 size-1.5 -translate-y-1/2 rounded-full bg-warning" />
          )}
        </span>

        <DayBar done={day.studiedHours} total={day.totalHours} maxHours={maxHours} />
        <DayMarkers deadlines={day.deadlines} courses={courses} />
        <DayDates dates={day.dates} />
      </span>
    </Link>
  )
}

/** Px height for `hours` on a scale where the busiest day fills the bar area. */
function barPx(hours: number, maxHours: number): number {
  if (hours <= 0 || maxHours <= 0) return 0
  return Math.max(MIN_BAR_PX, Math.round((hours / maxHours) * BAR_AREA_PX))
}

/**
 * One outlined box as tall as the day's scheduled hours, filled from the bottom up to the hours done
 * (the empty part of a past day is the missed time; the amber dot by the date says so). Bottom-aligned.
 */
function DayBar({ done, total, maxHours }: { done: number; total: number; maxHours: number }) {
  const totalPx = barPx(total, maxHours)
  // The fill sits inside the 1px border, so it is measured against the inner height
  const innerPx = Math.max(0, totalPx - 2)
  const fillPx = done <= 0 || total <= 0 ? 0 : Math.max(MIN_FILL_PX, Math.round((Math.min(done, total) / total) * innerPx))
  return (
    <span className="mt-2 flex h-12 w-3 flex-col justify-end sm:w-4">
      {totalPx > 0 ? (
        <span
          data-bar=""
          className="relative w-full overflow-hidden rounded-sm border border-primary-500"
          style={{ height: totalPx }}
        >
          {fillPx > 0 && <span data-fill="" className="absolute inset-x-0 bottom-0 bg-primary-600" style={{ height: fillPx }} />}
        </span>
      ) : (
        <span className="h-0.5 w-full rounded-full bg-line" />
      )}
    </span>
  )
}

/** Up to two "● CS360" markers (a cap for exams), then "+N". Phones: one marker with the count. */
function DayMarkers({ deadlines, courses }: { deadlines: TimelineDeadline[]; courses: CourseLookup }) {
  if (deadlines.length === 0) return <span className="mt-2 h-4" />
  const shown = deadlines.slice(0, MAX_MARKERS)
  const extra = deadlines.length - shown.length
  return (
    <span className="mt-2 flex min-h-4 w-full flex-col items-center gap-0.5 text-xs text-ink-muted">
      {/* Phones: one symbol + how many */}
      <span className="flex items-center gap-1 sm:hidden">
        <MarkerSymbol deadline={deadlines[0]} courses={courses} />
        {deadlines.length}
      </span>
      {/* Larger screens: course codes */}
      {shown.map((deadline) => (
        <span key={deadline.id} className="hidden max-w-full items-center gap-1 sm:flex">
          <MarkerSymbol deadline={deadline} courses={courses} />
          <span className="truncate">{courses.get(deadline.courseId)?.code}</span>
        </span>
      ))}
      {extra > 0 && <span className="hidden sm:block">+{extra}</span>}
    </span>
  )
}

/**
 * Semester dates starting this day: the category icon + a short label ("Holiday", "Midterms"), muted
 * (no status colour). Phones: the icon only. Nothing (and no space) when the day has none.
 */
function DayDates({ dates }: { dates: AcademicEvent[] }) {
  if (dates.length === 0) return null
  const [first] = dates
  const Icon = ACADEMIC_CATEGORY_ICON[first.category]
  return (
    <span data-timeline-date="" className="mt-1 flex w-full items-center justify-center gap-1 text-xs text-ink-muted">
      <Icon className="size-3.5 shrink-0" />
      <span className="hidden truncate sm:inline">{shortEventLabel(first)}</span>
      {dates.length > 1 && <span className="shrink-0">+{dates.length - 1}</span>}
    </span>
  )
}

function MarkerSymbol({ deadline, courses }: { deadline: TimelineDeadline; courses: CourseLookup }) {
  if (deadline.kind === 'exam') return <GraduationCap className="size-3.5 shrink-0 text-ink-muted" />
  const course = courses.get(deadline.courseId)
  return <span className={cn('size-2 shrink-0 rounded-full', course ? COURSE_ACCENT[course.color].line : 'bg-ink-muted')} />
}

const hoursText = (hours: number) => `${formatHours(hours)} ${hours === 1 ? 'hour' : 'hours'}`

/**
 * "Tuesday 8 December: 1.5 of 2.5 hours done, 1 hour missed. Due: nothing."
 * "Thursday 10 December: No study sessions. Due: nothing. Dates: Public holiday (no classes)."
 * "Saturday 12 December, today: 1 of 2.5 hours done, 1.5 hours still planned. Due: CS301 Heap lab."
 */
function daySentence(day: TimelineDay, courses: CourseLookup): string {
  const label = `${formatWeekdayDayMonth(day.date)}${day.isToday ? ', today' : ''}`
  let hours = 'No study sessions.'
  if (day.totalHours > 0) {
    const details = [`${formatHours(day.studiedHours)} of ${hoursText(day.totalHours)} done`]
    if (day.missedHours > 0) details.push(`${hoursText(day.missedHours)} missed`)
    if (day.plannedHours > 0) details.push(`${hoursText(day.plannedHours)} still planned`)
    hours = `${details.join(', ')}.`
  }
  const parts = [`${label}: ${hours}`]
  const due = day.deadlines.map((deadline) => {
    const code = courses.get(deadline.courseId)?.code
    return `${code ? `${code} ` : ''}${deadline.title}${deadline.kind === 'exam' ? ' (exam)' : ''}`
  })
  parts.push(`Due: ${due.length > 0 ? due.join(', ') : 'nothing'}.`)
  if (day.dates.length > 0) parts.push(`Dates: ${day.dates.map((event) => event.title).join(', ')}.`)
  return parts.join(' ')
}
