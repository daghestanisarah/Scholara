/**
 * Form values for one calendar date (the review rows of the import and the add/edit dialog):
 * every precision keeps its own fields, so switching precision back and forth loses nothing.
 */
import {
  eventEnd,
  isDateOnly,
  monthBounds,
  parseDateOnly,
  rangeText,
  teachingWeekBounds,
  teachingWeekNumber,
  toDateOnly,
} from '@/lib/academicCalendar'
import { dateAt, dayParts, formatDateWith } from '@/lib/dates'
import type { AcademicEvent, AcademicEventCategory, DatePrecision } from '@/types'

export interface EventFormValues {
  title: string
  category: AcademicEventCategory
  precision: DatePrecision
  /** `day` */
  date: string
  /** `range` */
  start: string
  end: string
  /** `week`: teaching week number. */
  week: string
  /** `month`: "YYYY-MM". */
  month: string
  /** Empty = not course-specific. */
  courseId: string
  note: string
}

export type EventFormErrors = Partial<Record<'title' | 'date' | 'start' | 'end' | 'week' | 'month', string>>

export const TITLE_MAX_LENGTH = 120

type EventDates = Pick<AcademicEvent, 'title' | 'category' | 'start' | 'end' | 'precision' | 'courseId' | 'note'>

export function toFormValues(event: EventDates, weekOne: Date): EventFormValues {
  const start = parseDateOnly(event.start)
  return {
    title: event.title,
    category: event.category,
    precision: event.precision,
    date: event.start,
    start: event.start,
    end: eventEnd(event),
    week: String(Math.max(1, teachingWeekNumber(start, weekOne))),
    month: event.start.slice(0, 7),
    courseId: event.courseId ?? '',
    note: event.note ?? '',
  }
}

/** A new date on `day` (Add date). */
export function emptyFormValues(day: Date, weekOne: Date): EventFormValues {
  const value = toDateOnly(day)
  return toFormValues({ title: '', category: 'other', start: value, precision: 'day' }, weekOne)
}

export function validateEventForm(values: EventFormValues): EventFormErrors {
  const errors: EventFormErrors = {}
  const title = values.title.trim()
  if (!title) errors.title = 'Enter a name for this date.'
  else if (title.length > TITLE_MAX_LENGTH) errors.title = `Keep the name under ${TITLE_MAX_LENGTH} characters.`
  switch (values.precision) {
    case 'day':
      if (!isDateOnly(values.date)) errors.date = 'Choose a date.'
      break
    case 'range':
      if (!isDateOnly(values.start)) errors.start = 'Choose the first day.'
      if (!isDateOnly(values.end)) errors.end = 'Choose the last day.'
      else if (isDateOnly(values.start) && values.end < values.start) errors.end = 'The last day can’t be before the first day.'
      break
    case 'week':
      if (!(Number(values.week) >= 1)) errors.week = 'Choose a week.'
      break
    case 'month':
      if (!/^\d{4}-\d{2}$/.test(values.month)) errors.month = 'Choose a month.'
      break
  }
  return errors
}

/** The dates the values describe (call after `validateEventForm` found no errors). A one-day range becomes a day. */
export function eventFromForm(values: EventFormValues, weekOne: Date): EventDates {
  let dates: Pick<AcademicEvent, 'start' | 'end' | 'precision'>
  switch (values.precision) {
    case 'day':
      dates = { start: values.date, precision: 'day' }
      break
    case 'range':
      dates = values.start === values.end ? { start: values.start, precision: 'day' } : { start: values.start, end: values.end, precision: 'range' }
      break
    case 'week':
      dates = { ...teachingWeekBounds(Number(values.week), weekOne), precision: 'week' }
      break
    case 'month': {
      const [year, month] = values.month.split('-').map(Number)
      dates = { ...monthBounds(year, month - 1), precision: 'month' }
      break
    }
  }
  const note = values.note.trim()
  return {
    title: values.title.trim(),
    category: values.category,
    ...dates,
    ...(values.courseId ? { courseId: values.courseId } : {}),
    ...(note ? { note } : {}),
  }
}

/** "Week 8 · 16–22 Nov" options for the week field (weeks 1–20, plus the current value if outside). */
export function weekOptions(weekOne: Date, current: string): { value: string; label: string }[] {
  const last = Math.max(20, Number(current) || 0)
  return Array.from({ length: last }, (_, index) => {
    const bounds = teachingWeekBounds(index + 1, weekOne)
    return { value: String(index + 1), label: `Week ${index + 1} · ${rangeText(parseDateOnly(bounds.start), parseDateOnly(bounds.end))}` }
  })
}

/** "January 2027" options: 6 months before the reference date to 12 after, plus the current value. */
export function monthOptions(referenceDate: Date, current: string): { value: string; label: string }[] {
  const values = new Set<string>()
  for (let offset = -6; offset <= 12; offset += 1) {
    const { year, monthIndex } = dayParts(referenceDate)
    const date = dateAt(year, monthIndex + offset, 1)
    values.add(toDateOnly(date).slice(0, 7))
  }
  if (/^\d{4}-\d{2}$/.test(current)) values.add(current)
  return [...values].sort().map((value) => ({
    value,
    label: formatDateWith(parseDateOnly(`${value}-01`), { month: 'long', year: 'numeric' }),
  }))
}

/**
 * A calm note for dates to double-check (never an error): vague dates plan for their start (D-037).
 * Null when there's nothing to say.
 */
export function vagueNote(values: Pick<EventFormValues, 'precision' | 'month' | 'week'>, weekOne: Date): string | null {
  if (values.precision === 'month' && /^\d{4}-\d{2}$/.test(values.month)) {
    const month = formatDateWith(parseDateOnly(`${values.month}-01`), { month: 'long' })
    return `Only the month is given. Scholara will plan for the start of ${month}.`
  }
  if (values.precision === 'week' && Number(values.week) >= 1) {
    const start = parseDateOnly(teachingWeekBounds(Number(values.week), weekOne).start)
    return `Only the week is given. Scholara will plan for ${formatDateWith(start, { weekday: 'long', day: 'numeric', month: 'long' })}.`
  }
  return null
}
