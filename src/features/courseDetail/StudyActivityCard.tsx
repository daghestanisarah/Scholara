import { CalendarX, Clock } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { TextLink } from '@/components/ui/TextLink'
import { sessionHours } from '@/features/overview/overviewSelectors'
import { formatHours, pluralize } from '@/lib/academics'
import { cn } from '@/lib/cn'
import { formatTime, isSameDay } from '@/lib/dates'
import { ROUTES } from '@/routes/paths'
import type { StudySession } from '@/types'
import { SESSION_TYPE_LABEL, sessionStatusBadge } from './courseDetailSelectors'

interface StudyActivityCardProps {
  sessions: StudySession[]
  now: Date
  className?: string
}

/**
 * The course's study sessions from the schedule, with their completion status.
 * Completed sessions are what the weekly progress above is calculated from.
 */
export function StudyActivityCard({ sessions, now, className }: StudyActivityCardProps) {
  const completed = sessions.filter((session) => session.status === 'completed').length

  return (
    <Card className={className}>
      <CardHeader
        title="Study activity"
        description={sessions.length > 0 ? `${completed} of ${pluralize(sessions.length, 'session')} completed` : undefined}
        action={<TextLink to={ROUTES.PLANNER}>Open planner</TextLink>}
      />

      {sessions.length === 0 ? (
        <EmptyState icon={CalendarX} title="No study sessions" description="No sessions are scheduled for this course yet." />
      ) : (
        <ul className="-my-3 divide-y divide-line">
          {sessions.map((session) => {
            const status = sessionStatusBadge(session, now)
            const start = new Date(session.start)
            const today = isSameDay(start, now)
            return (
              <li key={session.id} className="flex items-center gap-3 py-3 sm:gap-4">
                {/* Small calendar tile: weekday + day of month */}
                <span
                  className={cn(
                    'flex w-11 shrink-0 flex-col items-center rounded-control border py-1 leading-tight',
                    today ? 'border-primary-200 bg-primary-50 text-primary-700' : 'border-line bg-canvas text-ink-muted',
                  )}
                >
                  <span className="text-xs font-medium">
                    {start.toLocaleDateString('en-GB', { weekday: 'short' })}
                  </span>
                  <span className="text-base font-semibold text-ink tabular-nums">{start.getDate()}</span>
                </span>

                {/* Phones: badge under the text so the title keeps the full width. From `sm`: badge on the right. */}
                <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div className="min-w-0">
                    <p className={cn('font-medium', session.status === 'completed' ? 'text-ink-muted' : 'text-ink')}>
                      {session.title}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted tabular-nums">
                      <Clock aria-hidden="true" className="size-3.5 shrink-0" />
                      <span>
                        {SESSION_TYPE_LABEL[session.type]} · {formatTime(session.start)}–{formatTime(session.end)} ·{' '}
                        {formatHours(sessionHours(session))} h
                      </span>
                    </p>
                  </div>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
