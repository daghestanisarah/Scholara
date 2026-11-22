import { Link } from 'react-router-dom'
import { ChartNoAxesColumn, Flag } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { formatHours } from '@/lib/academics'
import { cn } from '@/lib/cn'
import { PACE_STATUS_LABEL, type PaceStatus } from '@/lib/coursePace'
import { courseDetailPath } from '@/routes/paths'
import type { CourseWeekItem, NextDeadline } from './overviewSelectors'

/** One color per status, used for the tag, the bar fill, the deadline text and the flag. */
const STATUS_TONE: Record<PaceStatus, 'danger' | 'warning' | 'success'> = {
  at_risk: 'danger',
  behind: 'warning',
  on_track: 'success',
}

const STATUS_TEXT: Record<PaceStatus, string> = {
  at_risk: 'text-danger',
  behind: 'text-warning',
  on_track: 'text-success',
}

interface CourseWeekCardProps {
  /** Already sorted by risk (see `selectCourseWeek`). */
  items: CourseWeekItem[]
  className?: string
}

/** Row 3 (full width): this week's study hours per course vs. where the student should be by today. */
export function CourseWeekCard({ items, className }: CourseWeekCardProps) {
  return (
    <Card className={className}>
      <CardHeader
        title="This week by course"
        description="Study hours against each course’s weekly target"
        action={<span className="text-sm text-ink-muted">Sorted by risk</span>}
      />

      {items.length === 0 ? (
        <EmptyState
          icon={ChartNoAxesColumn}
          title="Weekly course progress isn’t available yet"
          description="Once your courses have weekly study targets, your progress will appear here."
        />
      ) : (
        <>
          <ul className="divide-y divide-line border-t border-line">
            {items.map((item) => (
              <li key={item.course.id} className="py-1">
                <CourseWeekRow item={item} />
              </li>
            ))}
          </ul>

          {/* Legend for the vertical tick on every bar */}
          <p className="mt-3 flex items-center gap-2 border-t border-line pt-4 text-xs text-ink-muted">
            <span aria-hidden="true" className="h-3.5 w-0.5 rounded-full bg-ink" />
            Where you should be by today · hours come from completed study sessions
          </p>
        </>
      )}
    </Card>
  )
}

function CourseWeekRow({ item }: { item: CourseWeekItem }) {
  const { course, status, nextDeadline } = item
  const statusLabel = PACE_STATUS_LABEL[status]
  const hoursText = `${formatHours(item.hoursDone)} of ${formatHours(item.hoursTarget)} hrs`
  const deadlineText = nextDeadline ? formatNextDeadline(nextDeadline) : 'No upcoming deadlines'

  return (
    // The whole row is one link to the course page. The aria-label gives screen
    // readers a short summary instead of reading every piece separately.
    <Link
      to={courseDetailPath(course.id)}
      aria-label={`${course.code} ${course.title}: ${statusLabel}. ${hoursText} studied, ${formatHours(item.expectedHours)} expected by today. ${deadlineText}.`}
      className="-mx-3 block rounded-control px-3 py-3 transition-colors duration-150 hover:bg-canvas"
    >
      {/* A. Course name + status tag */}
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-medium text-ink">
          {course.code} <span className="font-normal text-ink-muted">·</span> {course.title}
        </p>
        <Badge tone={STATUS_TONE[status]} className="shrink-0">
          {statusLabel}
        </Badge>
      </div>

      {/* B. Bar = actual hours; tick = expected hours by today (two independent values) */}
      <ProgressBar
        className="mt-3"
        value={item.actualPercent}
        marker={item.expectedPercent}
        tone={STATUS_TONE[status]}
        label={`${course.code} study hours this week`}
        valueText={`${hoursText}; ${formatHours(item.expectedHours)} expected by today`}
      />

      {/* C. Hours on the left, nearest deadline on the right (wraps under on narrow screens) */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <span className="text-ink-muted tabular-nums">{hoursText}</span>
        <span
          title={nextDeadline?.title}
          className={cn('flex items-center gap-1.5 font-medium', nextDeadline ? STATUS_TEXT[status] : 'text-ink-muted')}
        >
          <Flag aria-hidden="true" className="size-4 shrink-0" />
          {deadlineText}
        </span>
      </div>
    </Link>
  )
}

/** "Assignment today", "Quiz tomorrow", "Project in 9 days" */
function formatNextDeadline({ label, daysUntil }: NextDeadline): string {
  if (daysUntil <= 0) return `${label} today`
  if (daysUntil === 1) return `${label} tomorrow`
  return `${label} in ${daysUntil} days`
}
