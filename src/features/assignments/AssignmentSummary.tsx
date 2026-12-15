import { CircleAlert, CircleCheck, Clock, Layers, type LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { DUE_SOON_WITHIN_DAYS, type AssessmentSummary } from './assignmentSelectors'

interface Stat {
  label: string
  value: number
  hint: string
  icon: LucideIcon
  /** Soft background + icon color of the tile. */
  tile: string
  /** Number colour when it needs attention (default `text-ink`). */
  valueClass?: string
}

/** Same neutral tile as the planner's Sessions card. */
const NEUTRAL_TILE = 'bg-canvas text-ink-muted'

/** Four counts at the top of the page, always for ALL items (not affected by filters). */
export function AssignmentSummary({ summary }: { summary: AssessmentSummary }) {
  const stats: Stat[] = [
    {
      label: 'Total',
      value: summary.total,
      hint: 'Assignments, projects and exams',
      icon: Layers,
      tile: 'bg-primary-50 text-primary-600',
    },
    {
      label: 'Due soon',
      value: summary.dueSoon,
      hint: `Within ${DUE_SOON_WITHIN_DAYS} days`,
      icon: Clock,
      // Counts 3 days, but amber means "today or tomorrow" (countdownTone, D-032): neutral otherwise
      tile: summary.dueTodayOrTomorrow > 0 ? 'bg-warning-soft text-warning' : NEUTRAL_TILE,
      valueClass: summary.dueTodayOrTomorrow > 0 ? 'text-warning' : undefined,
    },
    {
      label: 'Overdue',
      value: summary.overdue,
      hint: 'Past due, not submitted',
      icon: CircleAlert,
      tile: summary.overdue > 0 ? 'bg-danger-soft text-danger' : NEUTRAL_TILE,
      valueClass: summary.overdue > 0 ? 'text-danger' : undefined,
    },
    {
      label: 'Completed',
      value: summary.completed,
      hint: 'Submitted, graded or taken',
      icon: CircleCheck,
      tile: 'bg-success-soft text-success',
    },
  ]

  return (
    <dl className="mb-6 grid grid-cols-2 gap-4 lg:mb-8 lg:grid-cols-4 lg:gap-6">
      {stats.map((stat) => (
        <Card key={stat.label} padding="md">
          <div className="flex items-start justify-between gap-3">
            <dt className="text-sm font-medium text-ink-muted">{stat.label}</dt>
            <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-control', stat.tile)}>
              <stat.icon aria-hidden="true" className="size-4" />
            </span>
          </div>
          <dd className={cn('mt-1 text-h1 tabular-nums', stat.valueClass ?? 'text-ink')}>{stat.value}</dd>
          <dd className="mt-0.5 text-xs text-ink-muted">{stat.hint}</dd>
        </Card>
      ))}
    </dl>
  )
}
