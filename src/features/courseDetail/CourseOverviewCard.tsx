import { CalendarCheck, Flag } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { CourseWeekItem } from '@/features/overview/overviewSelectors'
import { PaceStatusTag } from '@/features/overview/PaceStatusTag'
import { COUNTDOWN_TEXT_CLASS, countdownTone, formatHours } from '@/lib/academics'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatShortDate } from '@/lib/dates'
import type { Course } from '@/types'

/**
 * Encouraging, concrete reason for the status (D-032), built from the same numbers the status uses,
 * e.g. "You’ve studied 0 of 5 h. About 1.7 h by today keeps you on pace." Overdue work comes first.
 */
function statusExplanation(item: CourseWeekItem): string {
  const done = formatHours(item.hoursDone)
  const target = formatHours(item.hoursTarget)
  const expected = Math.round(item.expectedHours * 10) / 10
  const parts = [`You’ve studied ${done} of ${target} h.`]
  if (item.hoursDone >= expected || expected < 0.1) parts.push('You’re on pace.')
  else parts.push(`About ${formatHours(expected)} h by today keeps you on pace.`)
  if (item.nextDeadline?.overdue) parts.push(`${item.nextDeadline.title} is overdue. Submitting it comes first.`)
  else if (item.status === 'at_risk') parts.push(`A deadline is coming up, so a session ${item.sessionDay} helps.`)
  return parts.join(' ')
}

/** "1 day", "3 days" (how late or how long until). */
function daysText(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`
}

interface CourseOverviewCardProps {
  course: Course
  /** Undefined when the course has no weekly study target in the data. */
  item: CourseWeekItem | undefined
  className?: string
}

/** This week at a glance: study hours vs. target, nearest deadline and overall status. */
export function CourseOverviewCard({ course, item, className }: CourseOverviewCardProps) {
  return (
    <Card padding="none" className={cn('relative overflow-hidden', className)}>
      <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-1', COURSE_ACCENT[course.color].line)} />
      <h2 className="sr-only">This week in {course.code}</h2>

      {!item ? (
        <EmptyState
          icon={CalendarCheck}
          title="Weekly progress isn’t available yet"
          description="This course doesn’t have a weekly study target yet."
        />
      ) : (
        // Three sections: side by side from `md`, stacked with dividers on phones
        <div className="grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
          {/* Weekly study progress */}
          <section className="p-5 pt-6 sm:p-6 sm:pt-7">
            <p className="text-sm font-medium text-ink-muted">Weekly study</p>
            <p className="mt-2 text-ink tabular-nums">
              <span className="text-h1">{formatHours(item.hoursDone)}</span>
              <span className="text-ink-muted"> / {formatHours(item.hoursTarget)} hrs</span>
            </p>
            <ProgressBar
              className="mt-3"
              value={item.actualPercent}
              marker={item.expectedPercent}
              label={`${course.code} study hours this week`}
              valueText={`${formatHours(item.hoursDone)} of ${formatHours(item.hoursTarget)} hours; ${formatHours(item.expectedHours)} expected by today`}
            />
            <p className="mt-2 flex items-center gap-2 text-xs text-ink-muted">
              <span aria-hidden="true" className="h-3 w-0.5 rounded-full bg-ink" />
              Where you should be by today
            </p>
          </section>

          {/* Nearest upcoming deadline */}
          <section className="p-5 sm:p-6 md:pt-7">
            <p className="text-sm font-medium text-ink-muted">Next deadline</p>
            {item.nextDeadline ? (
              <>
                {item.nextDeadline.overdue ? (
                  // Overdue work is shown first (D-032), once, in red
                  <p className="mt-2 tabular-nums">
                    <span className="text-h1 text-danger">Overdue</span>
                    {item.nextDeadline.daysUntil < 0 && (
                      <span className="text-ink-muted"> by {daysText(-item.nextDeadline.daysUntil)}</span>
                    )}
                  </p>
                ) : (
                  <p className="mt-2 text-ink tabular-nums">
                    <span className={cn('text-h1', COUNTDOWN_TEXT_CLASS[countdownTone(item.nextDeadline.daysUntil)])}>
                      {item.nextDeadline.daysUntil}
                    </span>
                    <span className="text-ink-muted"> {item.nextDeadline.daysUntil === 1 ? 'day' : 'days'} left</span>
                  </p>
                )}
                <p className="mt-2 font-medium text-ink">{item.nextDeadline.title}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
                  <Flag aria-hidden="true" className="size-3.5 shrink-0" />
                  {item.nextDeadline.label} · {formatShortDate(item.nextDeadline.date)}
                </p>
              </>
            ) : (
              <p className="mt-2 text-ink-muted">No upcoming deadlines</p>
            )}
          </section>

          {/* Overall status (same rules as the Overview and My Courses) */}
          <section className="p-5 sm:p-6 md:pt-7">
            <p className="text-sm font-medium text-ink-muted">Status this week</p>
            <div className="mt-3">
              <PaceStatusTag status={item.status} label={item.statusLabel} />
            </div>
            <p className="mt-3 text-sm text-ink-muted">{statusExplanation(item)}</p>
          </section>
        </div>
      )}
    </Card>
  )
}
