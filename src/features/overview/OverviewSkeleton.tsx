import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { OVERVIEW_GRID } from './overviewLayout'

function Block({ className }: { className: string }) {
  return <div className={cn('rounded bg-line', className)} />
}

/** Static loading placeholder in the same 4-row layout as the Overview. */
export function OverviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your overview">
      <div className="mb-6 space-y-2 lg:mb-8">
        <Block className="h-4 w-48" />
        <Block className="h-8 w-72" />
        <Block className="h-4 w-96 max-w-full" />
      </div>
      <div className={OVERVIEW_GRID.grid}>
        {[OVERVIEW_GRID.wide, OVERVIEW_GRID.narrow, OVERVIEW_GRID.wide, OVERVIEW_GRID.narrow, OVERVIEW_GRID.full].map(
          (span, index) => (
            <Card key={index} tone={index === 0 ? 'brand' : 'default'} className={cn('space-y-3', span)}>
              <Block className="h-5 w-40" />
              <Block className="h-12 w-full" />
              <Block className="h-12 w-full" />
            </Card>
          ),
        )}
      </div>
    </div>
  )
}
