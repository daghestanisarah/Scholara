import { Link } from 'react-router-dom'
import { ChartNoAxesColumn, Flag } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { COUNTDOWN_TEXT_CLASS, countdownTone, formatHours } from '@/lib/academics'
import { cn } from '@/lib/cn'
import { PACE_STATUS_LABEL } from '@/lib/coursePace'
import { courseDetailPath } from '@/routes/paths'
import type { CourseWeekItem, NextDeadline } from './overviewSelectors'
import { PaceStatusTag } from './PaceStatusTag'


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
        <PaceStatusTag status={status} className="shrink-0" />
      </div>

      {/* B. Bar = actual hours; tick = expected hours by today (two independent values) */}
      <ProgressBar
        className="mt-3"
        value={item.actualPercent}
        marker={item.expectedPercent}
        label={`${course.code} study hours this week`}
        valueText={`${hoursText}; ${formatHours(item.expectedHours)} expected by today`}
      />

      {/* C. Hours on the left, nearest deadline on the right (wraps under on narrow screens) */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <span className="text-ink-muted tabular-nums">{hoursText}</span>
        <span
          title={nextDeadline?.title}
          // Countdown rule (D-032): red overdue, amber today/tomorrow, otherwise muted. Not the pace colour.
          className={cn('flex items-center gap-1.5 font-medium', deadlineClass(nextDeadline))}
        >
          <Flag aria-hidden="true" className="size-4 shrink-0" />
          {deadlineText}
        </span>
      </div>
    </Link>
  )
}

function deadlineClass(deadline: NextDeadline | null): string {
  if (!deadline) return 'text-ink-muted'
  const tone = countdownTone(deadline.daysUntil, deadline.overdue)
  return tone === 'none' ? 'text-ink-muted' : COUNTDOWN_TEXT_CLASS[tone]
}

/** "Assignment overdue", "Assignment today", "Quiz tomorrow", "Project in 9 days" */
function formatNextDeadline({ label, daysUntil, overdue }: NextDeadline): string {
  if (overdue) return `${label} overdue`
  if (daysUntil <= 0) return `${label} today`
  if (daysUntil === 1) return `${label} tomorrow`
  return `${label} in ${daysUntil} days`
}
