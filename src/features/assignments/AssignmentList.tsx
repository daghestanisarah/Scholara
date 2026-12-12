import { Badge } from '@/components/ui/Badge'
import { ComplexityMeter } from '@/components/ui/ComplexityMeter'
import { ADDED_BY_YOU_LABEL, COUNTDOWN_TEXT_CLASS, countdownTone } from '@/lib/academics'
import { cn } from '@/lib/cn'
import { CourseLabel } from '@/components/course/CourseLabel'
import { ASSESSMENT_STATUS_BADGE, itemDateText, type AssessmentListItem } from '@/lib/assessments'
import { CategoryIcon } from './CategoryIcon'
import { dueText } from './assignmentSelectors'

interface AssignmentListProps {
  items: AssessmentListItem[]
  onSelect: (item: AssessmentListItem) => void
}

/** The filtered list. Each row is a button that opens the item's details. */
export function AssignmentList({ items, onSelect }: AssignmentListProps) {
  return (
    <ul className="-my-3 divide-y divide-line">
      {items.map((item) => {
        const status = ASSESSMENT_STATUS_BADGE[item.status]
        const completed = item.status === 'completed'
        return (
          <li key={item.key} className="py-1">
            {/* Block wrapper with negative margins: the hover background reaches into the card padding */}
            <div className="-mx-3">
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => onSelect(item)}
                className="group flex w-full gap-3 rounded-control px-3 py-2.5 text-left transition-colors duration-150 hover:bg-canvas sm:gap-4"
              >
                <CategoryIcon category={item.category} className="mt-0.5" />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'font-medium transition-colors duration-150 group-hover:text-primary-700',
                          completed ? 'text-ink-muted' : 'text-ink',
                        )}
                      >
                        {item.title}
                      </p>
                      <CourseLabel course={item.course} className="mt-0.5 text-xs text-ink-muted" />
                    </div>

                    {/* Due date: countdown + date for open work, just the date for completed work */}
                    <div className="shrink-0 sm:text-right">
                      {completed ? (
                        <p className="text-sm text-ink-muted tabular-nums">{itemDateText(item)}</p>
                      ) : (
                        <>
                          <p
                            className={cn(
                              'text-sm font-medium whitespace-nowrap',
                              COUNTDOWN_TEXT_CLASS[countdownTone(item.daysRemaining, item.status === 'overdue')],
                            )}
                          >
                            {dueText(item)}
                          </p>
                          <p className="text-xs text-ink-muted tabular-nums">{itemDateText(item)}</p>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge>{item.typeLabel}</Badge>
                    {/* Overdue is already said by the red countdown above: one signal per fact (D-032) */}
                    {item.status !== 'overdue' && <Badge tone={status.tone}>{status.label}</Badge>}
                    {item.complexity && <ComplexityMeter complexity={item.complexity} className="ml-1" />}
                    {item.addedByStudent && <Badge>{ADDED_BY_YOU_LABEL}</Badge>}
                  </div>
                </div>
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
