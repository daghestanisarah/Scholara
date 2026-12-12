import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import type { Course, ExtractionConfidence } from '@/types'
import { validateEventForm, type EventFormValues } from './calendarForm'
import type { ReviewRow } from './reviewRows'
import { EventFormFields } from './EventFormFields'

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
  onAdd: () => void
}

const CONFIDENCE_NOTE: Record<ExtractionConfidence, string | undefined> = {
  high: undefined,
  medium: 'Please check this date.',
  low: 'This date was hard to read. Please check it.',
}

/** Step 3 of the import: every found date as an editable row, grouped by the month it was found in. */
export function ReviewList({ rows, showErrors, courses, weekOne, referenceDate, disabled, onChange, onRemove, onAdd }: ReviewListProps) {
  const groups: { label: string; rows: ReviewRow[] }[] = []
  for (const row of rows) {
    const group = groups.find((candidate) => candidate.label === row.group)
    if (group) group.rows.push(row)
    else groups.push({ label: row.group, rows: [row] })
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.label} aria-label={group.label} className="space-y-3">
          <h3 className="text-sm font-medium text-ink-muted">{group.label}</h3>
          {group.rows.map((row) => {
            const errors = showErrors && row.keep ? validateEventForm(row.values) : {}
            const name = row.values.title.trim() || 'New date'
            const keepId = `review-${row.key}-keep`
            return (
              <fieldset
                key={row.key}
                className={cn('rounded-card border border-line bg-surface p-4 sm:p-5', !row.keep && 'bg-canvas')}
              >
                <legend className="sr-only">{name}</legend>
                <div className="mb-4 flex items-center gap-3">
                  {row.confidence !== undefined ? (
                    <label htmlFor={keepId} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                      <input
                        id={keepId}
                        type="checkbox"
                        checked={row.keep}
                        onChange={(event) => onChange(row.key, { keep: event.target.checked })}
                        disabled={disabled}
                        className="size-4 shrink-0 cursor-pointer accent-primary-600"
                      />
                      <span className={cn('truncate text-sm font-medium', row.keep ? 'text-ink' : 'text-ink-muted line-through')}>
                        {name}
                      </span>
                      <span className="sr-only">: keep this date</span>
                    </label>
                  ) : (
                    <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{name}</p>
                  )}
                  {row.confidence === undefined && (
                    <Button variant="ghost" size="sm" icon={Trash2} aria-label={`Remove ${name}`} onClick={() => onRemove(row.key)} disabled={disabled} />
                  )}
                </div>

                {row.keep ? (
                  <EventFormFields
                    idPrefix={`review-${row.key}`}
                    values={row.values}
                    errors={errors}
                    onChange={(patch) => onChange(row.key, { values: patch })}
                    courses={courses}
                    weekOne={weekOne}
                    referenceDate={referenceDate}
                    disabled={disabled}
                    extraNote={row.warning ?? (row.confidence ? CONFIDENCE_NOTE[row.confidence] : undefined)}
                  />
                ) : (
                  <p className="text-sm text-ink-muted">Not included. Tick the box to keep it.</p>
                )}

                {row.originalText && (
                  <p className="mt-4 border-t border-line pt-3 text-xs text-ink-muted">
                    <span className="font-medium">Found as:</span> {row.originalText}
                  </p>
                )}
              </fieldset>
            )
          })}
        </section>
      ))}

      <Button variant="secondary" icon={Plus} onClick={onAdd} disabled={disabled}>
        Add a date
      </Button>
    </div>
  )
}
