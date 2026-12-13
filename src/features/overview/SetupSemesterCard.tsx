import { Link } from 'react-router-dom'
import { CalendarRange, FileUp } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { buttonClasses } from '@/components/ui/buttonClasses'
import { cn } from '@/lib/cn'
import { ROUTES } from '@/routes/paths'

/**
 * "Set up your semester" (D-037): shown on the Overview only while there is no semester calendar.
 * One sentence and one action; the import's Cancel returns to the Overview.
 */
export function SetupSemesterCard({ className }: { className?: string }) {
  return (
    <Card className={cn('flex flex-col gap-4 sm:flex-row sm:items-center', className)}>
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-control bg-primary-50 text-primary-700"
      >
        <CalendarRange className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-h3 text-ink">Set up your semester</h2>
        <p className="mt-0.5 text-sm text-ink-muted">
          Upload your university’s academic calendar. Scholara marks exam periods, holidays and breaks, and plans around them.
        </p>
      </div>
      <Link
        to={ROUTES.CALENDAR_IMPORT}
        state={{ from: ROUTES.OVERVIEW }}
        className={cn(buttonClasses({ variant: 'primary' }), 'shrink-0')}
      >
        <FileUp aria-hidden="true" className="size-4" />
        Upload semester calendar
      </Link>
    </Card>
  )
}
