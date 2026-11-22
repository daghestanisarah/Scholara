import { ChartNoAxesColumn } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { formatHours, toPercent } from '@/lib/academics'
import type { WeeklyProgressItem } from './overviewSelectors'

interface WeeklyProgressCardProps {
  items: WeeklyProgressItem[]
  className?: string
}

/** Row 3, right: completed study hours this week vs. each course's weekly goal. */
export function WeeklyProgressCard({ items, className }: WeeklyProgressCardProps) {
  const totalDone = items.reduce((sum, item) => sum + item.hoursDone, 0)
  const totalGoal = items.reduce((sum, item) => sum + item.goalHours, 0)

  return (
    <Card className={className}>
      <CardHeader
        title="Weekly progress"
        description={
          items.length > 0
            ? `${formatHours(totalDone)} of ${formatHours(totalGoal)} study hours · ${toPercent(totalDone, totalGoal)}%`
            : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState icon={ChartNoAxesColumn} title="No progress yet" description="Study goals for your courses will appear here." />
      ) : (
        <>
          <ul className="space-y-4">
            {items.map((item) => (
              <li key={item.course.id}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-medium text-ink">{item.course.code}</span>{' '}
                    <span className="text-ink-muted">{item.course.title}</span>
                  </span>
                  <span className="shrink-0 text-ink-muted tabular-nums">
                    {formatHours(item.hoursDone)}/{formatHours(item.goalHours)} h ·{' '}
                    <span className="font-medium text-ink">{item.percent}%</span>
                  </span>
                </div>
                <ProgressBar
                  value={item.percent}
                  tone={item.percent >= 100 ? 'success' : 'primary'}
                  label={`${item.course.code} weekly study goal`}
                  valueText={`${formatHours(item.hoursDone)} of ${formatHours(item.goalHours)} hours`}
                />
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-ink-muted">Based on study sessions marked completed this week.</p>
        </>
      )}
    </Card>
  )
}
