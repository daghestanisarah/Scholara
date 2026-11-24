import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { COURSE_GRID } from './coursesLayout'

function Block({ className }: { className: string }) {
  return <div className={cn('rounded bg-line', className)} />
}

/** Static loading placeholder in the same shape as the course grid. */
export function CoursesSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your courses">
      <Block className="mb-6 h-10 w-full sm:max-w-sm" />
      <div className={COURSE_GRID}>
        {[0, 1, 2, 3].map((index) => (
          <Card key={index} padding="lg" className="space-y-4">
            <div className="flex gap-4">
              <Block className="size-10 shrink-0" />
              <div className="flex-1 space-y-2">
                <Block className="h-3 w-16" />
                <Block className="h-5 w-48" />
              </div>
            </div>
            <Block className="h-2 w-full" />
            <Block className="h-10 w-full" />
          </Card>
        ))}
      </div>
    </div>
  )
}
