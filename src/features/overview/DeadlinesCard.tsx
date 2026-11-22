import { CircleCheck, Clock, TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { TextLink } from '@/components/ui/TextLink'
import { COMPLEXITY_LABEL, COMPLEXITY_TONE } from '@/lib/academics'
import { cn } from '@/lib/cn'
import { formatDueIn, formatShortDate } from '@/lib/dates'
import { ROUTES } from '@/routes/paths'
import type { CourseLookup, DeadlineItem } from './overviewSelectors'

/** Due within this many days (or overdue) → highlighted as urgent. */
const URGENT_WITHIN_DAYS = 2

interface DeadlinesCardProps {
  deadlines: DeadlineItem[]
  courses: CourseLookup
  className?: string
}

/** Row 3, left: open assignments and projects, most urgent first. */
export function DeadlinesCard({ deadlines, courses, className }: DeadlinesCardProps) {
  return (
    <Card className={cn('@container', className)}>
      <CardHeader
        title="Upcoming deadlines"
        description="Sorted by urgency"
        action={<TextLink to={ROUTES.ASSIGNMENTS}>View all</TextLink>}
      />

      {deadlines.length === 0 ? (
        <EmptyState icon={CircleCheck} title="You’re all caught up" description="No open assignments or projects." />
      ) : (
        <ul className="-my-3 divide-y divide-line">
          {deadlines.map((item) => {
            const course = courses.get(item.courseId)
            const urgent = item.isOverdue || item.daysRemaining <= URGENT_WITHIN_DAYS
            const UrgencyIcon = item.isOverdue ? TriangleAlert : Clock

            return (
              <li key={item.id} className="flex flex-col gap-2 py-3 @lg:flex-row @lg:items-center @lg:gap-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{item.title}</p>
                  <p className="truncate text-xs text-ink-muted">
                    {item.kindLabel} · {course ? `${course.code} ${course.title}` : 'Unknown course'}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 @lg:justify-end">
                  <Badge tone={COMPLEXITY_TONE[item.complexity]}>
                    {COMPLEXITY_LABEL[item.complexity]}
                    <span className="sr-only @lg:not-sr-only"> complexity</span>
                  </Badge>
                  <div className="text-right whitespace-nowrap @lg:w-36">
                    <p
                      className={cn(
                        'flex items-center justify-end gap-1 text-sm font-medium',
                        item.isOverdue ? 'text-danger' : urgent ? 'text-warning' : 'text-ink',
                      )}
                    >
                      {urgent && <UrgencyIcon aria-hidden="true" className="size-3.5 shrink-0" />}
                      {formatDueIn(item.daysRemaining)}
                    </p>
                    <p className="text-xs text-ink-muted">{formatShortDate(item.dueDate)}</p>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
