import { Link } from 'react-router-dom'
import { ArrowUpRight, BookOpen, CalendarClock } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { CourseWeekItem } from '@/features/overview/overviewSelectors'
import { formatHours } from '@/lib/academics'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { PACE_STATUS_LABEL, type PaceStatus } from '@/lib/coursePace'
import { formatDueIn, formatShortDate } from '@/lib/dates'
import { courseDetailPath } from '@/routes/paths'

const STATUS_TONE: Record<PaceStatus, 'danger' | 'warning' | 'success'> = {
  at_risk: 'danger',
  behind: 'warning',
  on_track: 'success',
}

/** One course in the My Courses grid. The whole card is a link to the course page. */
export function CourseCard({ item }: { item: CourseWeekItem }) {
  const { course, nextDeadline, status } = item
  const accent = COURSE_ACCENT[course.color]
  const hoursText = `${formatHours(item.hoursDone)} of ${formatHours(item.hoursTarget)} hrs`
  const deadlineText = nextDeadline
    ? `${nextDeadline.title}, ${nextDeadline.label.toLowerCase()} ${formatDueIn(nextDeadline.daysUntil).toLowerCase()}`
    : 'No upcoming deadlines'

  return (
    <Link
      to={courseDetailPath(course.id)}
      // Short summary for screen readers instead of reading every piece of the card
      aria-label={`${course.code} ${course.title}. ${PACE_STATUS_LABEL[status]}: ${hoursText} this week. Next: ${deadlineText}.`}
      className="group block h-full rounded-card"
    >
      <Card
        padding="none"
        className="relative flex h-full flex-col overflow-hidden transition-[box-shadow,border-color] duration-200 group-hover:border-primary-200 group-hover:shadow-raised"
      >
        {/* Subtle course accent: a thin line along the top edge */}
        <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-1', accent.line)} />

        <div className="flex flex-1 flex-col p-5 pt-6 sm:p-6 sm:pt-7">
          {/* Header: accent icon tile, code, title, instructor, arrow */}
          <div className="flex items-start gap-4">
            <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-control', accent.tile)}>
              <BookOpen aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium tracking-wide text-ink-muted">{course.code}</p>
              <h2 className="text-h3 text-ink transition-colors duration-200 group-hover:text-primary-600">
                {course.title}
              </h2>
              <p className="mt-0.5 truncate text-sm text-ink-muted">{course.instructor}</p>
            </div>
            <ArrowUpRight
              aria-hidden="true"
              className="size-5 shrink-0 text-ink-muted transition-[color,translate] duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary-600"
            />
          </div>

          {/* Weekly study progress (hours from completed study sessions) */}
          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-ink">This week</p>
              <Badge tone={STATUS_TONE[status]}>{PACE_STATUS_LABEL[status]}</Badge>
            </div>
            <ProgressBar
              value={item.actualPercent}
              marker={item.expectedPercent}
              label={`${course.code} study hours this week`}
              valueText={`${hoursText}; ${formatHours(item.expectedHours)} expected by today`}
            />
            <p className="mt-2 text-sm text-ink-muted tabular-nums">{hoursText}</p>
          </div>

          {/* Nearest upcoming deadline, pinned to the bottom so all cards line up */}
          <div className="mt-auto pt-5">
            <div className="flex items-start gap-3 border-t border-line pt-4">
              <CalendarClock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-muted" />
              {nextDeadline ? (
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{nextDeadline.title}</p>
                  <p className="text-xs text-ink-muted">
                    {nextDeadline.label} · {formatDueIn(nextDeadline.daysUntil)} · {formatShortDate(nextDeadline.date)}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-ink-muted">No upcoming deadlines</p>
              )}
            </div>
          </div>
        </div>
      </Card>
    </Link>
  )
}
