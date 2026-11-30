import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'

function Block({ className }: { className: string }) {
  return <div className={cn('rounded bg-line', className)} />
}

/** Static loading placeholder in the shape of the summary cards, toolbar and list. */
export function AssignmentsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your assignments">
      <div className="mb-6 grid grid-cols-2 gap-4 lg:mb-8 lg:grid-cols-4 lg:gap-6">
        {[0, 1, 2, 3].map((index) => (
          <Card key={index} className="space-y-3">
            <Block className="h-4 w-20" />
            <Block className="h-7 w-10" />
          </Card>
        ))}
      </div>
      <Block className="mb-3 h-10 w-full sm:w-96" />
      <Block className="mb-4 h-10 w-full md:max-w-xs" />
      <Card className="space-y-5">
        {[0, 1, 2, 3, 4].map((index) => (
          <div key={index} className="flex gap-4">
            <Block className="size-9 shrink-0" />
            <div className="flex-1 space-y-2">
              <Block className="h-4 w-2/3" />
              <Block className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </Card>
    </div>
  )
}
