import { CalendarDays, GraduationCap, Info, MapPin, Timer } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { TextLink } from '@/components/ui/TextLink'
import { countdownText, eventDateText, isVague } from '@/lib/academicCalendar'
import { cn } from '@/lib/cn'
import { formatShortDate, formatTime } from '@/lib/dates'
import { calendarEventPath, ROUTES } from '@/routes/paths'
import type { CourseLookup } from '@/lib/courses'
import type { AcademicEvent } from '@/types'
import type { UpcomingExam } from './overviewSelectors'

interface NextExamCardProps {
  /** Upcoming exams, soonest first. */
  exams: UpcomingExam[]
  courses: CourseLookup
  /** Fallback when no exact exam is ahead: the next exam period from the semester calendar (D-037). */
  period?: AcademicEvent | null
  weekOne?: Date | null
  now: Date
  className?: string
}

/**
 * Next to Today's plan: countdown to the next exam, plus the one after it (compact, D-033). With no
 * exact exam ahead, the next exam period from the semester calendar ("Final exams · January (dates TBA)").
 */
export function NextExamCard({ exams, courses, period, weekOne, now, className }: NextExamCardProps) {
  const [next, following] = exams

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Next exam" action={<TextLink to={ROUTES.ASSIGNMENTS}>All exams</TextLink>} />

      {!next && period ? (
        <ExamPeriod event={period} weekOne={weekOne ?? null} now={now} />
      ) : !next ? (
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

function ExamPeriod({ event, weekOne, now }: { event: AcademicEvent; weekOne: Date | null; now: Date }) {
  const countdown = countdownText(event, now)
  return (
    <div data-exam-period="">
      <p className="text-h2 text-primary-600">{countdown.charAt(0).toUpperCase() + countdown.slice(1)}</p>
      <div className="mt-3">
        <p className="text-xs font-medium text-primary-600">{event.category === 'exam_day' ? 'Exam day' : 'Exam period'}</p>
        <p className="text-h3 text-ink">{event.title}</p>
        <p className="text-ink-muted">{eventDateText(event, weekOne)}</p>
      </div>
      {isVague(event) && (
        <p className="mt-3 flex items-start gap-2 text-sm text-ink-muted">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>The exact dates aren’t announced yet. Scholara plans for the start of the period.</span>
        </p>
      )}
      <p className="mt-3 text-sm">
        <TextLink to={calendarEventPath(event.id)}>View in Semester calendar</TextLink>
      </p>
    </div>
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
