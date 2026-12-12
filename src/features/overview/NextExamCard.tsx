import { CalendarDays, GraduationCap, MapPin, Timer } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { TextLink } from '@/components/ui/TextLink'
import { cn } from '@/lib/cn'
import { formatShortDate, formatTime } from '@/lib/dates'
import { ROUTES } from '@/routes/paths'
import type { CourseLookup } from '@/lib/courses'
import type { UpcomingExam } from './overviewSelectors'

interface NextExamCardProps {
  /** Upcoming exams, soonest first. */
  exams: UpcomingExam[]
  courses: CourseLookup
  className?: string
}

/** Next to Today's plan: countdown to the next exam, plus the one after it (compact, D-033). */
export function NextExamCard({ exams, courses, className }: NextExamCardProps) {
  const [next, following] = exams

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Next exam" action={<TextLink to={ROUTES.ASSIGNMENTS}>All exams</TextLink>} />

      {!next ? (
        <EmptyState
          icon={GraduationCap}
          title="No upcoming exams"
          description="Exams from your courses will appear here."
          className="flex-1"
        />
      ) : (
        <>
          <Countdown days={next.daysRemaining} />

          <div className="mt-3">
            <p className="text-xs font-medium text-primary-600">{courses.get(next.exam.courseId)?.code}</p>
            <p className="text-h3 text-ink">{courses.get(next.exam.courseId)?.title ?? 'Unknown course'}</p>
            <p className="text-ink-muted">{next.exam.title}</p>
          </div>

          <ul className="mt-3 space-y-1 text-sm text-ink">
            <ExamDetail icon={<CalendarDays className="size-4" />}>
              {formatShortDate(next.exam.date)} · {formatTime(next.exam.date)}
            </ExamDetail>
            <ExamDetail icon={<MapPin className="size-4" />}>{next.exam.location}</ExamDetail>
            <ExamDetail icon={<Timer className="size-4" />}>{next.exam.durationMinutes} minutes</ExamDetail>
          </ul>

          {following && (
            // Right under the details: when the row is taller, the spare room goes below the card's content
            <div className="mt-4">
              <p className="border-t border-line pt-3 text-xs text-ink-muted">
                Then:{' '}
                <span className="font-medium text-ink">
                  {courses.get(following.exam.courseId)?.code} {following.exam.title}
                </span>{' '}
                in {following.daysRemaining} {following.daysRemaining === 1 ? 'day' : 'days'}
              </p>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

function Countdown({ days }: { days: number }) {
  if (days <= 1) {
    return <p className="text-display text-primary-600">{days === 0 ? 'Today' : 'Tomorrow'}</p>
  }
  return (
    <p className="flex items-baseline gap-2">
      <span className="text-metric text-primary-600 tabular-nums">{days}</span>
      <span className="text-h3 text-ink-muted">days to go</span>
    </p>
  )
}

function ExamDetail({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className="shrink-0 text-ink-muted">
        {icon}
      </span>
      <span className="min-w-0 truncate">{children}</span>
    </li>
  )
}
