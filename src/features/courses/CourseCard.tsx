import { Link } from 'react-router-dom'
import { ArrowUpRight, BookOpen, CalendarClock } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { PaceStatusTag } from '@/components/course/PaceStatusTag'
import { COUNTDOWN_TEXT_CLASS, countdownTone, formatHours } from '@/lib/academics'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatDueIn, formatShortDate } from '@/lib/dates'
import { courseDetailPath } from '@/routes/paths'
import type { CourseWeekItem } from '@/lib/courseWeek'

/** One course in the My Courses grid. The whole card is a link to the course page. */
export function CourseCard({ item }: { item: CourseWeekItem }) {
  const { course, nextDeadline, status } = item
  const hasTarget = item.hoursTarget > 0
  const accent = COURSE_ACCENT[course.color]
  const hoursText = `${formatHours(item.hoursDone)} of ${formatHours(item.hoursTarget)} hrs`
  // An item overdue since earlier today still says "Overdue", not "Due today"
  const dueIn = nextDeadline && (nextDeadline.overdue && nextDeadline.daysUntil >= 0 ? 'Overdue' : formatDueIn(nextDeadline.daysUntil))
  const dueTone = nextDeadline ? countdownTone(nextDeadline.daysUntil, nextDeadline.overdue) : 'none'
  const deadlineText = nextDeadline
    ? `${nextDeadline.title}, ${nextDeadline.label.toLowerCase()} ${dueIn?.toLowerCase()}`
    : 'No upcoming deadlines'

  return (
    <Link
      to={courseDetailPath(course.id)}
      // Short summary for screen readers instead of reading every piece of the card
      aria-label={`${course.code} ${course.title}. ${hasTarget ? `${item.statusLabel}: ${hoursText} this week` : 'No weekly target yet'}. Next: ${deadlineText}.`}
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
              {hasTarget && <PaceStatusTag status={status} label={item.statusLabel} />}
            </div>
            {hasTarget ? (
              <>
                <ProgressBar
                  value={item.actualPercent}
                  marker={item.expectedPercent}
                  label={`${course.code} study hours this week`}
                  valueText={`${hoursText}; ${formatHours(item.expectedHours)} expected by today`}
                />
                <p className="mt-2 text-sm text-ink-muted tabular-nums">{hoursText}</p>
              </>
            ) : (
              <p className="text-sm text-ink-muted">No weekly target yet</p>
            )}
          </div>

          {/* Nearest upcoming deadline, pinned to the bottom so all cards line up */}
          <div className="mt-auto pt-5">
            <div className="flex items-start gap-3 border-t border-line pt-4">
              <CalendarClock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-muted" />
              {nextDeadline ? (
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{nextDeadline.title}</p>
                  <p className="text-xs text-ink-muted">
                    {nextDeadline.label} ·{' '}
                    {/* Countdown rule (D-032): only overdue / today / tomorrow get a colour */}
                    <span className={cn(dueTone !== 'none' && `font-medium ${COUNTDOWN_TEXT_CLASS[dueTone]}`)}>{dueIn}</span> ·{' '}
                    {formatShortDate(nextDeadline.date)}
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
