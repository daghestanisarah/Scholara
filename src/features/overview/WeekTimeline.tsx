import { Link } from 'react-router-dom'
import { GraduationCap } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { formatHours } from '@/lib/academics'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatWeekday, formatWeekdayDayMonth } from '@/lib/dates'
import { ROUTES } from '@/routes/paths'
import type { CourseLookup } from '@/lib/courses'
import type { TimelineDay, TimelineDeadline, WeekTimeline as WeekTimelineData } from './overviewSelectors'

/** Height of the bar area in px (Tailwind `h-12`). */
const BAR_AREA_PX = 48
/** Smallest visible bar part, so a short session still shows. */
const MIN_BAR_PX = 4
/** Deadline markers shown per day before "+N". */
const MAX_MARKERS = 2

interface WeekTimelineProps {
  timeline: WeekTimelineData
  courses: CourseLookup
  className?: string
}

/**
 * "This week" (D-033): Monday–Sunday as 7 columns. Solid navy = hours studied, dashed outline = hours
 * still planned, markers = deadlines and exams that day. Each day links to the Study Planner (which
 * opens on the current week). The visuals are hidden from screen readers; each link has a sentence.
 */
export function WeekTimeline({ timeline, courses, className }: WeekTimelineProps) {
  return (
    <Card className={className}>
      <CardHeader
        title="This week"
        description="Solid = studied · Outlined = planned"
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
          {day.date.getDate()}
          {/* Missed sessions: always just right of the date, whatever the column width
              (amber is allowed for missed by the colour budget) */}
          {day.missedCount > 0 && (
            <span className="absolute top-1/2 left-full ml-0.5 size-1.5 -translate-y-1/2 rounded-full bg-warning" />
          )}
        </span>

        <DayBar studied={day.studiedHours} planned={day.plannedHours} maxHours={maxHours} />
        <DayMarkers deadlines={day.deadlines} courses={courses} />
      </span>
    </Link>
  )
}

/** Px height for `hours` on a scale where the busiest day fills the bar area. */
function barPx(hours: number, maxHours: number): number {
  if (hours <= 0 || maxHours <= 0) return 0
  return Math.max(MIN_BAR_PX, Math.round((hours / maxHours) * BAR_AREA_PX))
}

/** Planned (dashed outline) on top of studied (solid), bottom-aligned. */
function DayBar({ studied, planned, maxHours }: { studied: number; planned: number; maxHours: number }) {
  const studiedPx = barPx(studied, maxHours)
  const plannedPx = barPx(planned, maxHours)
  return (
    <span className="mt-2 flex h-12 w-3 flex-col justify-end sm:w-4">
      {plannedPx > 0 && (
        <span
          className={cn('w-full border border-dashed border-primary-500', studiedPx > 0 ? 'rounded-t-sm border-b-0' : 'rounded-sm')}
          style={{ height: plannedPx }}
        />
      )}
      {studiedPx > 0 && (
        <span className={cn('w-full bg-primary-600', plannedPx > 0 ? 'rounded-b-sm' : 'rounded-sm')} style={{ height: studiedPx }} />
      )}
      {studiedPx === 0 && plannedPx === 0 && <span className="h-0.5 w-full rounded-full bg-line" />}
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

function MarkerSymbol({ deadline, courses }: { deadline: TimelineDeadline; courses: CourseLookup }) {
  if (deadline.kind === 'exam') return <GraduationCap className="size-3.5 shrink-0 text-ink-muted" />
  const course = courses.get(deadline.courseId)
  return <span className={cn('size-2 shrink-0 rounded-full', course ? COURSE_ACCENT[course.color].line : 'bg-ink-muted')} />
}

/** "Wednesday 9 December, today: 0 of 2.5 hours studied, 2.5 hours planned. Due: nothing." */
function daySentence(day: TimelineDay, courses: CourseLookup): string {
  const all = day.studiedHours + day.plannedHours + day.missedHours
  const parts = [
    `${formatWeekdayDayMonth(day.date)}${day.isToday ? ', today' : ''}: ${formatHours(day.studiedHours)} of ${formatHours(all)} ${all === 1 ? 'hour' : 'hours'} studied, ${formatHours(day.plannedHours)} ${day.plannedHours === 1 ? 'hour' : 'hours'} planned.`,
  ]
  if (day.missedCount > 0) parts.push(`${day.missedCount} missed ${day.missedCount === 1 ? 'session' : 'sessions'}.`)
  const due = day.deadlines.map((deadline) => {
    const code = courses.get(deadline.courseId)?.code
    return `${code ? `${code} ` : ''}${deadline.title}${deadline.kind === 'exam' ? ' (exam)' : ''}`
  })
  parts.push(`Due: ${due.length > 0 ? due.join(', ') : 'nothing'}.`)
  return parts.join(' ')
}
