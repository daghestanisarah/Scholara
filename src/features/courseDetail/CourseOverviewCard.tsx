import { CalendarCheck, Flag } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { CourseWeekItem } from '@/features/overview/overviewSelectors'
import { formatHours } from '@/lib/academics'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { PACE_STATUS_LABEL, type PaceStatus } from '@/lib/coursePace'
import { formatShortDate } from '@/lib/dates'
import type { Course } from '@/types'

const STATUS_TONE: Record<PaceStatus, 'danger' | 'warning' | 'success'> = {
  at_risk: 'danger',
  behind: 'warning',
  on_track: 'success',
}

/** Plain-language reason for the status, built from the same numbers the status uses. */
function statusExplanation(item: CourseWeekItem): string {
  const done = formatHours(item.hoursDone)
  const expected = formatHours(Math.round(item.expectedHours * 10) / 10)
  if (item.status === 'on_track') return `You’ve studied ${done} h, at or above the ${expected} h expected by now.`
  if (item.status === 'at_risk') return `You’re below the ${expected} h expected by now and a deadline is 3 days away or less.`
  return `You’re below the ${expected} h expected by now. Your next deadline is more than 3 days away.`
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
                <p className="mt-2 text-ink tabular-nums">
                  <span className="text-h1">{item.nextDeadline.daysUntil}</span>
                  <span className="text-ink-muted"> {item.nextDeadline.daysUntil === 1 ? 'day' : 'days'} left</span>
                </p>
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
              <Badge tone={STATUS_TONE[item.status]}>{PACE_STATUS_LABEL[item.status]}</Badge>
            </div>
            <p className="mt-3 text-sm text-ink-muted">{statusExplanation(item)}</p>
          </section>
        </div>
      )}
    </Card>
  )
}
