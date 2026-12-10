import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { OVERVIEW_GRID } from './overviewLayout'

function Block({ className }: { className: string }) {
  return <div className={cn('rounded bg-line', className)} />
}

/**
 * Static loading placeholder in the Overview's layout (D-033): greeting, This week, Today's plan +
 * Next exam, Course pace. The focus card and the reminders appear only when needed, so they have no
 * placeholder (reminders are last, so nothing below them moves).
 */
export function OverviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your overview">
      <div className="mb-6 space-y-2 lg:mb-8">
        <Block className="h-4 w-48" />
        <Block className="h-8 w-72" />
        <Block className="h-4 w-96 max-w-full" />
      </div>
      <div className={OVERVIEW_GRID.grid}>
        <Card className={cn('space-y-4', OVERVIEW_GRID.full)}>
          <Block className="h-5 w-32" />
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {Array.from({ length: 7 }, (_, index) => (
              <Block key={index} className="h-28" />
            ))}
          </div>
        </Card>
        <Card tone="brand" className={cn('space-y-3', OVERVIEW_GRID.wide)}>
          <Block className="h-10 w-48" />
          <Block className="h-16 w-full" />
          <Block className="h-16 w-full" />
        </Card>
        <Card className={cn('space-y-3', OVERVIEW_GRID.narrow)}>
          <Block className="h-5 w-28" />
          <Block className="h-12 w-32" />
          <Block className="h-16 w-full" />
        </Card>
        <Card className={cn('space-y-3', OVERVIEW_GRID.full)}>
          <Block className="h-5 w-36" />
          <div className="grid gap-4 lg:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <Block key={index} className="h-10" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
