import { Info } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { ACADEMIC_CATEGORIES, ACADEMIC_CATEGORY_LABEL, PRECISION_LABEL, PRECISIONS } from '@/lib/academicCalendar'
import type { AcademicEventCategory, Course, DatePrecision } from '@/types'
import { monthOptions, TITLE_MAX_LENGTH, vagueNote, weekOptions, type EventFormErrors, type EventFormValues } from './calendarForm'

interface EventFormFieldsProps {
  /** Unique per form (ids of the fields). */
  idPrefix: string
  values: EventFormValues
  /** Errors to show (pass {} until the student tries to save). */
  errors: EventFormErrors
  onChange: (patch: Partial<EventFormValues>) => void
  courses: Course[]
  weekOne: Date
  referenceDate: Date
  disabled?: boolean
  /** The optional note (the add/edit dialog; the import review leaves it out). */
  showNote?: boolean
  /** A reason to double-check from the extraction (e.g. "Only the month is given"), shown with the plan note. */
  extraNote?: string
  /** Focus the name when the dialog opens. */
  autoFocusTitle?: boolean
  /** Three columns from `sm` (import review rows): name, type, how exact / dates, course. */
  compact?: boolean
}

/**
 * The fields of one calendar date: name, category, how exact the dates are, the date fields for
 * that precision, and an optional course. Shared by the import review and the add/edit dialog.
 */
export function EventFormFields({
  idPrefix,
  values,
  errors,
  onChange,
  courses,
  weekOne,
  referenceDate,
  disabled,
  showNote = false,
  extraNote,
  autoFocusTitle = false,
  compact = false,
}: EventFormFieldsProps) {
  const planNote = vagueNote(values, weekOne)
  const note = planNote ?? extraNote
  // The course fills the rest of the last row: one date field leaves 2 of 3 columns (compact), a range leaves 1 of 2
  const oneDateField = values.precision !== 'range'
  const courseSpan = compact ? (oneDateField ? 'sm:col-span-2' : undefined) : oneDateField ? undefined : 'sm:col-span-2'

  return (
    <div className={compact ? 'grid gap-3 sm:grid-cols-3' : 'grid gap-4 sm:grid-cols-2'}>
      <Input
        id={`${idPrefix}-title`}
        label="Name"
        value={values.title}
        data-autofocus={autoFocusTitle || undefined}
        maxLength={TITLE_MAX_LENGTH + 20}
        onChange={(event) => onChange({ title: event.target.value })}
        error={errors.title}
        disabled={disabled}
        className={compact ? undefined : 'sm:col-span-2'}
      />
      <Select
        id={`${idPrefix}-category`}
        label="Type"
        value={values.category}
        onChange={(event) => onChange({ category: event.target.value as AcademicEventCategory })}
        disabled={disabled}
      >
        {ACADEMIC_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {ACADEMIC_CATEGORY_LABEL[category]}
          </option>
        ))}
      </Select>
      <Select
        id={`${idPrefix}-precision`}
        label="How exact"
        value={values.precision}
        onChange={(event) => onChange({ precision: event.target.value as DatePrecision })}
        disabled={disabled}
      >
        {PRECISIONS.map((precision) => (
          <option key={precision} value={precision}>
            {PRECISION_LABEL[precision]}
          </option>
        ))}
      </Select>

      {values.precision === 'day' && (
        <Input
          id={`${idPrefix}-date`}
          type="date"
          label="Date"
          value={values.date}
          onChange={(event) => onChange({ date: event.target.value })}
          error={errors.date}
          disabled={disabled}
        />
      )}
      {values.precision === 'range' && (
        <>
          <Input
            id={`${idPrefix}-start`}
            type="date"
            label="First day"
            value={values.start}
            onChange={(event) => onChange({ start: event.target.value })}
            error={errors.start}
            disabled={disabled}
          />
          <Input
            id={`${idPrefix}-end`}
            type="date"
            label="Last day"
            value={values.end}
            min={values.start || undefined}
            onChange={(event) => onChange({ end: event.target.value })}
            error={errors.end}
            disabled={disabled}
          />
        </>
      )}
      {values.precision === 'week' && (
        <Select
          id={`${idPrefix}-week`}
          label="Teaching week"
          value={values.week}
          onChange={(event) => onChange({ week: event.target.value })}
          error={errors.week}
          disabled={disabled}
        >
          {weekOptions(weekOne, values.week).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      )}
      {values.precision === 'month' && (
        <Select
          id={`${idPrefix}-month`}
          label="Month"
          value={values.month}
          onChange={(event) => onChange({ month: event.target.value })}
          error={errors.month}
          disabled={disabled}
        >
          {monthOptions(referenceDate, values.month).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      )}

      <Select
        id={`${idPrefix}-course`}
        label="Course (optional)"
        value={values.courseId}
        onChange={(event) => onChange({ courseId: event.target.value })}
        disabled={disabled}
        className={courseSpan}
      >
        <option value="">All courses</option>
        {courses.map((course) => (
          <option key={course.id} value={course.id}>
            {course.code} · {course.title}
          </option>
        ))}
      </Select>

      {note && (
        <p className={cn('flex gap-1.5 text-sm text-ink-muted', compact ? 'sm:col-span-3' : 'sm:col-span-2')}>
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {note}
        </p>
      )}

      {showNote && (
        <Textarea
          id={`${idPrefix}-note`}
          label="Note (optional)"
          rows={2}
          value={values.note}
          onChange={(event) => onChange({ note: event.target.value })}
          disabled={disabled}
          className="sm:col-span-2"
        />
      )}
    </div>
  )
}
