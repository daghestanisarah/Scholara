import { ClipboardList, FolderKanban, GraduationCap, PartyPopper, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ComplexityMeter } from '@/components/ui/ComplexityMeter'
import { ADDED_BY_YOU_LABEL, COUNTDOWN_TEXT_CLASS, countdownTone, pluralize } from '@/lib/academics'
import { cn } from '@/lib/cn'
import { formatDueIn, formatShortDate, formatTime } from '@/lib/dates'
import type { AssessmentItem } from './courseDetailSelectors'

const KIND_ICON: Record<AssessmentItem['kind'], LucideIcon> = {
  assignment: ClipboardList,
  project: FolderKanban,
  exam: GraduationCap,
}

/**
 * The course's open assignments/projects and upcoming exams.
 * Rows are not links: there is no assessment detail page yet.
 */
export function AssessmentsCard({ items, className }: { items: AssessmentItem[]; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader
        title="Upcoming assessments"
        description={items.length > 0 ? `${pluralize(items.length, 'item')} still ahead, soonest first` : undefined}
      />

      {items.length === 0 ? (
        <EmptyState icon={PartyPopper} title="Nothing due" description="This course has no open assignments, projects or upcoming exams." />
      ) : (
        <ul className="-my-3 divide-y divide-line">
          {items.map((item) => {
            const Icon = KIND_ICON[item.kind]
            return (
              <li key={item.id} className="flex gap-3 py-3 sm:gap-4">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-control bg-canvas text-ink-muted">
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{item.title}</p>
                      <p className="text-xs text-ink-muted">
                        {item.typeLabel} · {formatShortDate(item.date)}
                        {item.kind === 'exam' && `, ${formatTime(item.date)}`}
                      </p>
                    </div>
                    <p
                      className={cn(
                        'shrink-0 text-sm font-medium whitespace-nowrap sm:text-right',
                        // Same countdown rule everywhere (D-032): red overdue, amber today/tomorrow
                        COUNTDOWN_TEXT_CLASS[countdownTone(item.daysRemaining, item.overdue)],
                      )}
                    >
                      {item.overdue && item.daysRemaining >= 0 ? 'Overdue' : formatDueIn(item.daysRemaining)}
                    </p>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {!item.overdue && <Badge tone={item.statusTone}>{item.statusLabel}</Badge>}
                    {item.complexity && <ComplexityMeter complexity={item.complexity} className="ml-1" />}
                    {item.addedByStudent && <Badge>{ADDED_BY_YOU_LABEL}</Badge>}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
