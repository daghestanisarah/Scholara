import { ChevronDown, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ACADEMIC_CATEGORY_ICON, ACADEMIC_CATEGORY_LABEL } from '@/lib/academicCalendar'
import { cn } from '@/lib/cn'
import type { Course, ExtractionConfidence } from '@/types'
import { validateEventForm, type EventFormValues } from './calendarForm'
import { EventFormFields } from './EventFormFields'
import { rowDateText, type ReviewRow } from './reviewRows'

interface ReviewListProps {
  rows: ReviewRow[]
  /** Show validation errors (after a save attempt). */
  showErrors: boolean
  courses: Course[]
  weekOne: Date
  referenceDate: Date
  disabled: boolean
  onChange: (key: string, patch: Partial<Omit<ReviewRow, 'values'>> & { values?: Partial<EventFormValues> }) => void
  onRemove: (key: string) => void
}

const CONFIDENCE_NOTE: Record<ExtractionConfidence, string | undefined> = {
  high: undefined,
  medium: 'Please check this date.',
  low: 'This date was hard to read. Please check it.',
}

/**
 * The import review: every date as one compact row (Keep, icon, name, date, type, Edit) grouped by
 * the month it was found in. Edit opens the date's fields inline; rows that need a check start open.
 */
export function ReviewList({
  rows,
  showErrors,
  courses,
  weekOne,
  referenceDate,
  disabled,
  onChange,
  onRemove,
}: ReviewListProps) {
  const groups: { label: string; rows: ReviewRow[] }[] = []
  for (const row of rows) {
    const group = groups.find((candidate) => candidate.label === row.group)
    if (group) group.rows.push(row)
    else groups.push({ label: row.group, rows: [row] })
  }

  return (
      <div className="overflow-hidden rounded-card border border-line bg-surface">
        {groups.map((group) => (
          <section key={group.label} aria-label={group.label}>
            <h3 className="border-b border-line bg-canvas px-4 py-1 text-xs font-medium text-ink-muted">{group.label}</h3>
            <ul className="divide-y divide-line border-b border-line last:border-b-0">
              {group.rows.map((row) => (
                <ReviewRowItem
                  key={row.key}
                  row={row}
                  showErrors={showErrors}
                  courses={courses}
                  weekOne={weekOne}
                  referenceDate={referenceDate}
                  disabled={disabled}
                  onChange={onChange}
                  onRemove={onRemove}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
  )
}

interface ReviewRowItemProps extends Pick<ReviewListProps, 'showErrors' | 'courses' | 'weekOne' | 'referenceDate' | 'disabled' | 'onChange' | 'onRemove'> {
  row: ReviewRow
}

function ReviewRowItem({ row, showErrors, courses, weekOne, referenceDate, disabled, onChange, onRemove }: ReviewRowItemProps) {
  const errors = showErrors && row.keep ? validateEventForm(row.values) : {}
  const hasErrors = Object.keys(errors).length > 0
  const name = row.values.title.trim() || 'New date'
  const id = `review-${row.key}`
  const Icon = ACADEMIC_CATEGORY_ICON[row.values.category]
  const dateText = rowDateText(row, weekOne)
  const found = row.confidence !== undefined

  return (
    <li data-review-row data-expanded={row.expanded} className={cn(!row.keep && 'bg-canvas')}>
      <fieldset className="min-w-0">
        <legend className="sr-only">{name}</legend>
        <div className="flex items-center gap-3 px-4 py-2">
          {found ? (
            <input
              type="checkbox"
              checked={row.keep}
              onChange={(event) => onChange(row.key, { keep: event.target.checked })}
              disabled={disabled}
              aria-label={`Keep ${name}`}
              className="size-4 shrink-0 cursor-pointer accent-primary-600"
            />
          ) : (
            <span aria-hidden="true" className="size-4 shrink-0" />
          )}
          <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-canvas text-ink-muted">
            <Icon aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className={cn('truncate text-sm font-medium', row.keep ? 'text-ink' : 'text-ink-muted line-through')}>{name}</p>
            <p className={cn('text-xs sm:truncate', hasErrors ? 'text-danger' : 'text-ink-muted')}>
              {hasErrors ? 'Needs a fix' : (dateText ?? 'Dates incomplete')} · {ACADEMIC_CATEGORY_LABEL[row.values.category]}
              {!row.keep && ' · Not included'}
            </p>
          </div>
          {!found && (
            <Button variant="ghost" size="sm" icon={Trash2} aria-label={`Remove ${name}`} onClick={() => onRemove(row.key)} disabled={disabled} />
          )}
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={row.expanded}
            aria-controls={row.expanded ? `${id}-fields` : undefined}
            aria-label={`Edit ${name}`}
            onClick={() => onChange(row.key, { expanded: !row.expanded })}
          >
            Edit
            <ChevronDown aria-hidden="true" className={cn('size-4 transition-transform', row.expanded && 'rotate-180')} />
          </Button>
        </div>

        {row.expanded && (
          <div id={`${id}-fields`} className="space-y-3 border-t border-line px-4 pt-3 pb-4">
            <EventFormFields
              idPrefix={id}
              values={row.values}
              errors={errors}
              onChange={(patch) => onChange(row.key, { values: patch })}
              courses={courses}
              weekOne={weekOne}
              referenceDate={referenceDate}
              disabled={disabled || !row.keep}
              extraNote={row.warning ?? (row.confidence ? CONFIDENCE_NOTE[row.confidence] : undefined)}
              compact
            />
            {row.originalText && (
              <p className="text-xs text-ink-muted">
                <span className="font-medium">Found as:</span> {row.originalText}
              </p>
            )}
          </div>
        )}
      </fieldset>
    </li>
  )
}
