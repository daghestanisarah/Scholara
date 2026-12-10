import { Link } from 'react-router-dom'
import { CircleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { buttonClasses } from '@/components/ui/buttonClasses'
import { TextLink } from '@/components/ui/TextLink'
import { formatHours } from '@/lib/academics'
import { cn } from '@/lib/cn'
import { itemPath } from '@/lib/itemPath'
import { assignmentsTabPath } from '@/routes/paths'
import type { Course } from '@/types'
import type { FocusItem } from './overviewSelectors'

interface FocusCardProps {
  /** The oldest overdue item (see `selectFocusItems`). */
  item: FocusItem
  course: Course | undefined
  /** How many other items are overdue. */
  moreCount: number
  onMarkSubmitted: (item: FocusItem) => void
  className?: string
}

/** "Due earlier today", "Due yesterday", "Due 3 days ago" */
function dueText(daysOverdue: number): string {
  if (daysOverdue === 0) return 'Due earlier today'
  if (daysOverdue === 1) return 'Due yesterday'
  return `Due ${daysOverdue} days ago`
}

/**
 * Overview focus card (D-033): one calm nudge about the oldest overdue assignment or project, shown
 * only while something is overdue. Amber, not red: red stays on the Assignments row.
 */
export function FocusCard({ item, course, moreCount, onMarkSubmitted, className }: FocusCardProps) {
  const meta = [course?.code, dueText(item.daysOverdue), item.estimatedHours > 0 && `About ${formatHours(item.estimatedHours)} h of work`]
    .filter(Boolean)
    .join(' · ')

  return (
    <section
      aria-label="Needs your attention"
      className={cn('rounded-card border border-warning-soft bg-warning-soft p-4 sm:p-5', className)}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 gap-3">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />
          <div className="min-w-0 text-warning">
            <h2 className="text-xs font-semibold tracking-wide uppercase">Needs your attention</h2>
            <p className="mt-1 font-semibold">{item.title}</p>
            <p className="mt-0.5 text-sm">{meta}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pl-8 sm:pl-0">
          <Link
            to={itemPath({ type: item.kind, id: item.id })}
            aria-label={`Open ${item.title}`}
            className={buttonClasses({ variant: 'secondary', size: 'sm' })}
          >
            Open
          </Link>
          <Button variant="secondary" size="sm" onClick={() => onMarkSubmitted(item)}>
            Mark as submitted
          </Button>
          {moreCount > 0 && (
            <TextLink to={assignmentsTabPath('overdue')} className="ml-1">
              {`+${moreCount} more overdue`}
            </TextLink>
          )}
        </div>
      </div>
    </section>
  )
}
