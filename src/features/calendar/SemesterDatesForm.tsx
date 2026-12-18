import type { ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { ACADEMIC_CATEGORY_LABEL, dayMonth, isDateOnly, parseDateOnly, PRECISION_LABEL } from '@/lib/academicCalendar'
import type { DatePrecision } from '@/types'
import { monthOptions, TITLE_MAX_LENGTH, weekOptions } from './calendarForm'
import {
  classesEndAfterWeeks,
  FINAL_PRECISIONS,
  MIDTERM_PRECISIONS,
  newBreak,
  SEMESTER_MAX_LENGTH,
  TEACHING_WEEKS_MAX,
  withPrecision,
  type BreakCategory,
  type BreakValues,
  type ClassesEndKind,
  type PeriodPrecision,
  type PeriodValues,
  type SemesterDatesErrors,
  type SemesterDatesValues,
} from './semesterDates'

/** Field ids: `semester-dates-<key>`, the keys of `SemesterDatesErrors`. */
export const SEMESTER_DATES_ID = 'semester-dates'
const fieldId = (key: string) => `${SEMESTER_DATES_ID}-${key}`

interface SemesterDatesFormProps {
  values: SemesterDatesValues
  /** Errors to show (pass {} until the student tries to save). */
  errors: SemesterDatesErrors
  onChange: (update: (current: SemesterDatesValues) => SemesterDatesValues) => void
  /** Teaching week 1 for the week lists (`formWeekOne`). */
  weekOne: Date
  referenceDate: Date
  disabled?: boolean
}

const CLASSES_END_LABEL: Record<ClassesEndKind, string> = {
  none: 'Not known yet',
  weeks: 'Number of teaching weeks',
  date: 'Last day of classes',
}

function Group({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <div className="border-t border-line pt-5 first:border-t-0 first:pt-0">
      <fieldset className="min-w-0">
        <legend className="text-h3 text-ink">{title}</legend>
        {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
        <div className="mt-4">{children}</div>
      </fieldset>
    </div>
  )
}

/**
 * The fields of "Enter your semester dates" (D-070): the semester, classes, exams, and breaks and
 * holidays as rows to add. Every optional period offers the calendar's date precisions (D-037).
 */
export function SemesterDatesForm({ values, errors, onChange, weekOne, referenceDate, disabled }: SemesterDatesFormProps) {
  const set = (patch: Partial<SemesterDatesValues>) => onChange((current) => ({ ...current, ...patch }))
  const setPeriod = (name: 'midterm' | 'final', patch: Partial<PeriodValues>) =>
    onChange((current) => ({ ...current, [name]: { ...current[name], ...patch } }))
  const setBreak = (key: string, patch: Partial<BreakValues>) =>
    onChange((current) => ({ ...current, breaks: current.breaks.map((row) => (row.key === key ? { ...row, ...patch } : row)) }))

  const weeks = Number(values.teachingWeeks)
  const weeksHint =
    values.classesEndKind === 'weeks' && /^\d+$/.test(values.teachingWeeks.trim()) && weeks >= 1 && weeks <= TEACHING_WEEKS_MAX
      ? `Classes end on ${dayMonth(parseDateOnly(classesEndAfterWeeks(weeks, weekOne)))}.`
      : 'Counted from the week classes start.'

  return (
    <div className="space-y-6">
      <Group title="The semester">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id={fieldId('semester')}
            label="Semester name"
            value={values.semester}
            maxLength={SEMESTER_MAX_LENGTH + 10}
            hint="For example “Fall 2026”."
            onChange={(event) => set({ semester: event.target.value })}
            error={errors.semester}
            disabled={disabled}
            className="sm:col-span-2"
          />
          <Input
            id={fieldId('start')}
            type="date"
            label="First day"
            value={values.start}
            onChange={(event) => set({ start: event.target.value })}
            error={errors.start}
            disabled={disabled}
          />
          <Input
            id={fieldId('end')}
            type="date"
            label="Last day"
            value={values.end}
            min={values.start || undefined}
            onChange={(event) => set({ end: event.target.value })}
            error={errors.end}
            disabled={disabled}
          />
        </div>
      </Group>

      <Group title="Classes" description="Optional. Teaching weeks count from the week classes start.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id={fieldId('classesStart')}
            type="date"
            label="Classes start (optional)"
            value={values.classesStart}
            min={values.start || undefined}
            hint="Leave it empty if classes start with the semester."
            onChange={(event) => set({ classesStart: event.target.value })}
            error={errors.classesStart}
            disabled={disabled}
            className="sm:col-span-2"
          />
          <Select
            id={fieldId('classesEndKind')}
            label="Classes end"
            value={values.classesEndKind}
            onChange={(event) => set({ classesEndKind: event.target.value as ClassesEndKind })}
            disabled={disabled}
          >
            {(Object.keys(CLASSES_END_LABEL) as ClassesEndKind[]).map((kind) => (
              <option key={kind} value={kind}>
                {CLASSES_END_LABEL[kind]}
              </option>
            ))}
          </Select>
          {values.classesEndKind === 'weeks' && (
            <Input
              id={fieldId('teachingWeeks')}
              type="number"
              inputMode="numeric"
              min={1}
              max={TEACHING_WEEKS_MAX}
              step={1}
              label="Teaching weeks"
              value={values.teachingWeeks}
              hint={weeksHint}
              onChange={(event) => set({ teachingWeeks: event.target.value })}
              error={errors.teachingWeeks}
              disabled={disabled}
            />
          )}
          {values.classesEndKind === 'date' && (
            <Input
              id={fieldId('classesEnd')}
              type="date"
              label="Last day of classes"
              value={values.classesEnd}
              min={values.classesStart || values.start || undefined}
              onChange={(event) => set({ classesEnd: event.target.value })}
              error={errors.classesEnd}
              disabled={disabled}
            />
          )}
        </div>
      </Group>

      <Group title="Exams" description="Optional. If only the week or the month is known, choose that: Scholara plans for its start.">
        <div className="space-y-5">
          <PeriodFields
            name="midterm"
            label={ACADEMIC_CATEGORY_LABEL.midterm_period}
            precisions={MIDTERM_PRECISIONS}
            period={values.midterm}
            errors={errors}
            weekOne={weekOne}
            referenceDate={referenceDate}
            disabled={disabled}
            onPrecision={(precision) => setPeriod('midterm', withPrecision(values.midterm, precision, values.end, referenceDate))}
            onChange={(patch) => setPeriod('midterm', patch)}
          />
          <PeriodFields
            name="final"
            label={ACADEMIC_CATEGORY_LABEL.final_period}
            precisions={FINAL_PRECISIONS}
            period={values.final}
            errors={errors}
            weekOne={weekOne}
            referenceDate={referenceDate}
            disabled={disabled}
            onPrecision={(precision) => setPeriod('final', withPrecision(values.final, precision, values.end, referenceDate))}
            onChange={(patch) => setPeriod('final', patch)}
          />
        </div>
      </Group>

      <Group title="Breaks and holidays" description="Optional. Days without classes: Scholara plans around them.">
        {values.breaks.length > 0 && (
          <ul className="mb-3 space-y-3">
            {values.breaks.map((row, index) => (
              <BreakRow
                key={row.key}
                row={row}
                number={index + 1}
                errors={errors}
                disabled={disabled}
                onChange={(patch) => setBreak(row.key, patch)}
                onRemove={() => onChange((current) => ({ ...current, breaks: current.breaks.filter((item) => item.key !== row.key) }))}
              />
            ))}
          </ul>
        )}
        <Button
          variant="ghost"
          size="sm"
          icon={Plus}
          disabled={disabled}
          className="-ml-3"
          onClick={() => onChange((current) => ({ ...current, breaks: [...current.breaks, newBreak()] }))}
        >
          Add a break or holiday
        </Button>
      </Group>
    </div>
  )
}

interface PeriodFieldsProps {
  name: 'midterm' | 'final'
  label: string
  precisions: DatePrecision[]
  period: PeriodValues
  errors: SemesterDatesErrors
  weekOne: Date
  referenceDate: Date
  disabled?: boolean
  onPrecision: (precision: PeriodPrecision) => void
  onChange: (patch: Partial<PeriodValues>) => void
}

function PeriodFields({ name, label, precisions, period, errors, weekOne, referenceDate, disabled, onPrecision, onChange }: PeriodFieldsProps) {
  const id = (field: string) => fieldId(`${name}-${field}`)
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Select
        id={id('precision')}
        label={label}
        value={period.precision}
        onChange={(event) => onPrecision(event.target.value as PeriodPrecision)}
        disabled={disabled}
        className={period.precision === 'none' || period.precision === 'range' ? 'sm:col-span-2' : undefined}
      >
        <option value="none">Not known yet</option>
        {precisions.map((precision) => (
          <option key={precision} value={precision}>
            {PRECISION_LABEL[precision]}
          </option>
        ))}
      </Select>
      {period.precision === 'day' && (
        <Input
          id={id('date')}
          type="date"
          label="Date"
          value={period.date}
          onChange={(event) => onChange({ date: event.target.value })}
          error={errors[`${name}-date`]}
          disabled={disabled}
        />
      )}
      {period.precision === 'range' && (
        <>
          <Input
            id={id('start')}
            type="date"
            label="First day"
            value={period.start}
            onChange={(event) => onChange({ start: event.target.value })}
            error={errors[`${name}-start`]}
            disabled={disabled}
          />
          <Input
            id={id('end')}
            type="date"
            label="Last day"
            value={period.end}
            min={period.start || undefined}
            onChange={(event) => onChange({ end: event.target.value })}
            error={errors[`${name}-end`]}
            disabled={disabled}
          />
        </>
      )}
      {period.precision === 'week' && (
        <Select
          id={id('week')}
          label="Teaching week"
          value={period.week}
          onChange={(event) => onChange({ week: event.target.value })}
          error={errors[`${name}-week`]}
          disabled={disabled}
        >
          {weekOptions(weekOne, period.week).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      )}
      {period.precision === 'month' && (
        <Select
          id={id('month')}
          label="Month"
          value={period.month}
          onChange={(event) => onChange({ month: event.target.value })}
          error={errors[`${name}-month`]}
          disabled={disabled}
        >
          {monthOptions(referenceDate, period.month).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      )}
    </div>
  )
}

interface BreakRowProps {
  row: BreakValues
  number: number
  errors: SemesterDatesErrors
  disabled?: boolean
  onChange: (patch: Partial<BreakValues>) => void
  onRemove: () => void
}

function BreakRow({ row, number, errors, disabled, onChange, onRemove }: BreakRowProps) {
  const key = `break-${row.key}`
  const name = row.title.trim() || `Break or holiday ${number}`
  return (
    <li className="rounded-card border border-line p-4">
      <fieldset className="min-w-0">
        <legend className="sr-only">{name}</legend>
        <div className="flex items-start gap-2">
          <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
            <Input
              id={fieldId(`${key}-title`)}
              label="Name"
              value={row.title}
              maxLength={TITLE_MAX_LENGTH + 20}
              onChange={(event) => onChange({ title: event.target.value })}
              error={errors[`${key}-title`]}
              disabled={disabled}
            />
            <Select
              id={fieldId(`${key}-category`)}
              label="Type"
              value={row.category}
              onChange={(event) => onChange({ category: event.target.value as BreakCategory })}
              disabled={disabled}
            >
              <option value="break">{ACADEMIC_CATEGORY_LABEL.break}</option>
              <option value="holiday">{ACADEMIC_CATEGORY_LABEL.holiday}</option>
            </Select>
            <Input
              id={fieldId(`${key}-start`)}
              type="date"
              label="First day"
              value={row.start}
              onChange={(event) => onChange({ start: event.target.value })}
              error={errors[`${key}-start`]}
              disabled={disabled}
            />
            <Input
              id={fieldId(`${key}-end`)}
              type="date"
              label="Last day (optional)"
              value={row.end}
              min={isDateOnly(row.start) ? row.start : undefined}
              hint="Empty for a single day."
              onChange={(event) => onChange({ end: event.target.value })}
              error={errors[`${key}-end`]}
              disabled={disabled}
            />
          </div>
          <Button variant="ghost" size="sm" icon={Trash2} aria-label={`Remove ${name}`} onClick={onRemove} disabled={disabled} className="mt-6 shrink-0" />
        </div>
      </fieldset>
    </li>
  )
}
