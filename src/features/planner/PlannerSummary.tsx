import { CalendarClock, CircleCheck, Hourglass, Layers, type LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { formatHours, pluralize, toPercent } from '@/lib/academics'
import { cn } from '@/lib/cn'
import type { WeekSummary } from './plannerSelectors'

interface Stat {
  label: string
  value: string
  hint: string
  icon: LucideIcon
  /** Soft background + icon color of the tile. */
  tile: string
}

interface PlannerSummaryProps {
  summary: WeekSummary
  /** "This week" or the week's date range. */
  weekLabel: string
}

/** Four compact totals for the week shown in the calendar, calculated from the session records. */
export function PlannerSummary({ summary, weekLabel }: PlannerSummaryProps) {
  const stats: Stat[] = [
    {
      label: 'Planned',
      value: `${formatHours(summary.plannedHours)} h`,
      hint: weekLabel,
      icon: CalendarClock,
      tile: 'bg-primary-50 text-primary-600',
    },
    {
      label: 'Completed',
      value: `${formatHours(summary.completedHours)} h`,
      hint: `${toPercent(summary.completedHours, summary.plannedHours)}% of planned`,
      icon: CircleCheck,
      tile: 'bg-success-soft text-success',
    },
    {
      label: 'Remaining',
      value: `${formatHours(summary.remainingHours)} h`,
      hint: summary.missedCount > 0 ? `Plus ${formatHours(summary.missedHours)} h missed` : 'Planned, not done yet',
      icon: Hourglass,
      // Planned time still ahead isn't a problem: neutral (D-032). Missed sessions show amber on the calendar.
      tile: 'bg-canvas text-ink-muted',
    },
    {
      label: 'Sessions',
      value: String(summary.sessionCount),
      hint: `${summary.completedCount} completed`,
      icon: Layers,
      tile: 'bg-canvas text-ink-muted',
    },
  ]

  return (
    <dl
      aria-label={`Study summary, ${weekLabel}: ${pluralize(summary.sessionCount, 'session')}`}
      className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6"
    >
      {stats.map((stat) => (
        <Card key={stat.label} padding="sm">
          <div className="flex items-start justify-between gap-3">
            <dt className="text-sm font-medium text-ink-muted">{stat.label}</dt>
            <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-control', stat.tile)}>
              <stat.icon aria-hidden="true" className="size-4" />
            </span>
          </div>
          <dd className="mt-0.5 text-h2 text-ink tabular-nums">{stat.value}</dd>
          <dd className="mt-0.5 truncate text-xs text-ink-muted">{stat.hint}</dd>
        </Card>
      ))}
    </dl>
  )
}
