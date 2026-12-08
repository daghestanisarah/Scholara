import { CalendarClock, CalendarX, Check, Clock } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { TextLink } from '@/components/ui/TextLink'
import { formatHours } from '@/lib/academics'
import { cn } from '@/lib/cn'
import { formatTime, formatWeekday } from '@/lib/dates'
import { ROUTES } from '@/routes/paths'
import type { ID, StudySession } from '@/types'
import {
  isSessionInProgress,
  sessionHours,
  type CourseLookup,
  type StudyPlan,
} from './overviewSelectors'

interface StudyPlanCardProps {
  plan: StudyPlan
  courses: CourseLookup
  now: Date
  onToggleCompleted: (session: StudySession) => void
  className?: string
}

/** Row 2, left: today's sessions with a completion toggle (light-navy brand card). */
export function StudyPlanCard({ plan, courses, now, onToggleCompleted, className }: StudyPlanCardProps) {
  const completedToday = plan.today.filter((session) => session.status === 'completed').length
  const description =
    plan.today.length > 0
      ? `${completedToday} of ${plan.today.length} completed today`
      : 'No study sessions scheduled for today'

  return (
    <Card tone="brand" className={className}>
      <CardHeader
        title="Today’s study plan"
        description={description}
        action={<TextLink to={ROUTES.PLANNER}>Open planner</TextLink>}
      />

      {plan.today.length === 0 && plan.comingUp.length === 0 ? (
        <EmptyState
          icon={CalendarX}
          title="Nothing scheduled"
          description="Your study planner has no upcoming sessions."
          className="rounded-control bg-surface"
        />
      ) : (
        <div className="space-y-4">
          {plan.today.length > 0 && (
            <ul className="space-y-2">
              {plan.today.map((session) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  courseLabel={courseLabel(courses, session.courseId)}
                  now={now}
                  onToggleCompleted={onToggleCompleted}
                />
              ))}
            </ul>
          )}

          {plan.comingUp.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium text-ink-muted">Coming up</p>
              <ul className="space-y-2">
                {plan.comingUp.map((session) => (
                  <SessionRow
                    key={session.id}
                    session={session}
                    courseLabel={courseLabel(courses, session.courseId)}
                    now={now}
                    upcomingDay={formatWeekday(session.start)}
                  />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

function courseLabel(courses: CourseLookup, courseId: ID): string {
  const course = courses.get(courseId)
  return course ? `${course.code} · ${course.title}` : 'Unknown course'
}

interface SessionRowProps {
  session: StudySession
  courseLabel: string
  now: Date
  /** Set for sessions on a later day: shows the day and hides the completion toggle. */
  upcomingDay?: string
  onToggleCompleted?: (session: StudySession) => void
}

function SessionRow({ session, courseLabel, now, upcomingDay, onToggleCompleted }: SessionRowProps) {
  const completed = session.status === 'completed'

  return (
    <li className="flex items-center gap-3 rounded-control border border-primary-100 bg-surface p-3 sm:gap-4 sm:px-4">
      {onToggleCompleted ? (
        <button
          type="button"
          aria-pressed={completed}
          aria-label={`Mark “${session.title}” as ${completed ? 'not completed' : 'completed'}`}
          onClick={() => onToggleCompleted(session)}
          className="-m-1.5 shrink-0 rounded-full p-1.5"
        >
          <span
            className={cn(
              'flex size-6 items-center justify-center rounded-full border-2 transition-colors',
              completed
                ? 'border-primary-fill bg-primary-fill text-white'
                : 'border-line-strong bg-surface hover:border-primary-500',
            )}
          >
            {completed && <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />}
          </span>
        </button>
      ) : (
        <span className="flex size-6 shrink-0 items-center justify-center text-ink-muted">
          <CalendarClock aria-hidden="true" className="size-5" />
        </span>
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-primary-600">{courseLabel}</p>
        <p className={cn('font-medium', completed ? 'text-ink-muted line-through' : 'text-ink')}>
          {session.title}
        </p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted tabular-nums">
          <Clock aria-hidden="true" className="size-3.5 shrink-0" />
          <span>
            {upcomingDay ? `${upcomingDay} · ` : ''}
            {formatTime(session.start)}–{formatTime(session.end)} · {formatHours(sessionHours(session))} h
          </span>
        </p>
      </div>

      <SessionStatusBadge session={session} now={now} upcomingDay={upcomingDay} />
    </li>
  )
}

function SessionStatusBadge({ session, now, upcomingDay }: { session: StudySession; now: Date; upcomingDay?: string }) {
  // "Upcoming" is low-value on phones, so it is hidden there to give the title more room
  if (upcomingDay) return <UpcomingBadge />
  if (session.status === 'completed') return <Badge tone="success">Completed</Badge>
  if (session.status === 'missed') return <Badge tone="warning">Missed</Badge>
  if (isSessionInProgress(session, now)) return <Badge tone="primary">Now</Badge>
  return <UpcomingBadge />
}

function UpcomingBadge() {
  return (
    <span className="hidden shrink-0 sm:block">
      <Badge>Upcoming</Badge>
    </span>
  )
}
