import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { PLANNER_GRID, PLANNER_MAIN, PLANNER_SIDE } from './plannerLayout'

function Block({ className }: { className: string }) {
  return <div className={cn('rounded bg-line', className)} />
}

/** Static loading placeholder in the shape of the summary, calendar and side panel. */
export function PlannerSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your study plan">
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        {[0, 1, 2, 3].map((index) => (
          <Card key={index} padding="sm" className="space-y-2">
            <Block className="h-4 w-20" />
            <Block className="h-6 w-12" />
          </Card>
        ))}
      </div>
      <div className={PLANNER_GRID}>
        <Card padding="none" className={PLANNER_MAIN}>
          <div className="flex gap-2 border-b border-line p-4">
            <Block className="h-8 w-24" />
            <Block className="h-8 w-40" />
          </div>
          <div className="grid h-96 grid-cols-7 gap-px p-4">
            {[0, 1, 2, 3, 4, 5, 6].map((index) => (
              <div key={index} className="space-y-3 px-1">
                <Block className="h-4 w-full" />
                <Block className={cn('w-full', index % 2 ? 'h-16' : 'h-10')} />
              </div>
            ))}
          </div>
        </Card>
        <Card className={cn('space-y-3', PLANNER_SIDE)}>
          <Block className="h-5 w-32" />
          <Block className="h-10 w-full" />
          {[0, 1, 2, 3].map((index) => (
            <Block key={index} className="h-16 w-full" />
          ))}
        </Card>
      </div>
    </div>
  )
}
