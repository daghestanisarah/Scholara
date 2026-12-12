import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'

function Block({ className }: { className: string }) {
  return <div className={cn('rounded bg-line', className)} />
}

/** Static loading placeholder in the same shape as the month grid and the side panel. */
export function CalendarSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your semester calendar" className="grid grid-cols-1 gap-6 xl:grid-cols-calendar">
      <Card padding="none">
        <div className="flex items-center gap-2 border-b border-line px-5 py-3">
          <Block className="mr-auto h-6 w-40" />
          <Block className="h-8 w-16" />
          <Block className="size-8" />
          <Block className="size-8" />
        </div>
        <div className="grid grid-cols-7">
          {Array.from({ length: 35 }, (_, index) => (
            <div key={index} className="min-h-11 border-b border-line p-1.5 sm:min-h-34 sm:border-r">
              <Block className="size-6 rounded-full" />
            </div>
          ))}
        </div>
      </Card>
      <Card className="space-y-4 self-start">
        <Block className="h-5 w-28" />
        {[0, 1, 2, 3, 4].map((index) => (
          <div key={index} className="flex gap-3">
            <Block className="size-7 shrink-0" />
            <div className="flex-1 space-y-2">
              <Block className="h-4 w-2/3" />
              <Block className="h-3 w-32" />
            </div>
          </div>
        ))}
      </Card>
    </div>
  )
}
