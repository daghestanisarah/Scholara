import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'

function Block({ className }: { className: string }) {
  return <div className={cn('rounded bg-line', className)} />
}

/** Static loading placeholder in the same shape as the toolbar and the material list. */
export function MaterialsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your study materials">
      <div className="mb-3 hidden gap-2 md:flex">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <Block key={index} className="h-8 w-24" />
        ))}
      </div>
      <Block className="mb-4 h-10 w-full md:max-w-sm" />
      <Block className="mb-3 h-4 w-40" />
      <Card className="space-y-5">
        {[0, 1, 2, 3, 4].map((index) => (
          <div key={index} className="flex gap-4">
            <Block className="size-10 shrink-0" />
            <div className="flex-1 space-y-2">
              <Block className="h-4 w-2/3" />
              <Block className="h-3 w-40" />
              <Block className="h-3 w-56" />
            </div>
          </div>
        ))}
      </Card>
    </div>
  )
}
