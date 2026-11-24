import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'

function Block({ className }: { className: string }) {
  return <div className={cn('rounded bg-line', className)} />
}

/** Static loading placeholder in the same layout as the Course Details page. */
export function CourseDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading course">
      <div className="mb-6 space-y-2 lg:mb-8">
        <Block className="h-4 w-40" />
        <Block className="h-4 w-56" />
        <Block className="h-8 w-80 max-w-full" />
        <Block className="h-4 w-full max-w-2xl" />
      </div>
      <div className="space-y-4 lg:space-y-6">
        <Card className="space-y-3">
          <Block className="h-5 w-40" />
          <Block className="h-2 w-full" />
        </Card>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:gap-6">
          {['lg:col-span-3', 'lg:col-span-2'].map((span) => (
            <Card key={span} className={cn('space-y-3', span)}>
              <Block className="h-5 w-48" />
              <Block className="h-12 w-full" />
              <Block className="h-12 w-full" />
              <Block className="h-12 w-full" />
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
