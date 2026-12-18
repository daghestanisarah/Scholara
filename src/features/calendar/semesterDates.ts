/**
 * "Enter your semester dates" (D-070): the form for students without a calendar file. It fills in
 * the same calendar records as the import (D-037), and opens filled in from the saved calendar.
 *
 * The form **owns** the semester's start and end, classes start and end, one midterm period, one
 * final exam period (the first of each that isn't course-specific) and every holiday and break that
 * isn't course-specific. Every other date (registration from an imported file, a course's exam day,
 * a second midterm period…) is kept as it is when the form saves. A date saved unchanged keeps its
 * record, so an imported date stays marked as imported.
 */
import {
  ACADEMIC_CATEGORY_LABEL,
  dayMonth,
  eventEnd,
  isDateOnly,
  parseDateOnly,
  sortEvents,
  teachingWeekBounds,
  toDateOnly,
} from '@/lib/academicCalendar'
import { startOfWeek } from '@/lib/dates'
import type { NewAcademicEvent } from '@/services/academicCalendarService'
import type { AcademicCalendar, AcademicEvent, AcademicEventCategory, DatePrecision } from '@/types'
import { eventFromForm, toFormValues, TITLE_MAX_LENGTH, validateEventForm, type EventFormValues } from './calendarForm'

/** The profile's limit for the semester's name (Settings → Profile). */
export const SEMESTER_MAX_LENGTH = 30
/** The most teaching weeks the "number of teaching weeks" field takes. */
export const TEACHING_WEEKS_MAX = 30

/** A period's dates, in any precision (D-037); `none` = not known yet (no record). */
export type PeriodPrecision = DatePrecision | 'none'

export interface PeriodValues {
  precision: PeriodPrecision
  /** `day` */
  date: string
  /** `range` */
  start: string
  end: string
  /** `week`: teaching week number. */
  week: string
  /** `month`: "YYYY-MM". */
  month: string
}

export type BreakCategory = Extract<AcademicEventCategory, 'holiday' | 'break'>

export interface BreakValues {
  /** Stable React key of the row. */
  key: string
  title: string
  category: BreakCategory
  start: string
  /** Empty = a single day. */
  end: string
}

/** How the end of classes is given: not yet, by the number of teaching weeks, or by its date. */
export type ClassesEndKind = 'none' | 'weeks' | 'date'

export interface SemesterDatesValues {
  semester: string
  start: string
  end: string
  /** Empty = classes start with the semester. */
  classesStart: string
  classesEndKind: ClassesEndKind
  teachingWeeks: string
  classesEnd: string
  midterm: PeriodValues
  final: PeriodValues
  breaks: BreakValues[]
}

/** Error messages by field id suffix ("start", "midterm-week", "break-3-title"…). */
export type SemesterDatesErrors = Partial<Record<string, string>>

/** The precisions each period offers, most likely first. */
export const MIDTERM_PRECISIONS: DatePrecision[] = ['week', 'day', 'range', 'month']
export const FINAL_PRECISIONS: DatePrecision[] = ['range', 'month', 'week', 'day']

const SINGLE_CATEGORIES = ['semester_start', 'semester_end', 'classes_start', 'classes_end', 'midterm_period', 'final_period'] as const
type SingleCategory = (typeof SINGLE_CATEGORIES)[number]

function isBreakCategory(category: AcademicEventCategory): category is BreakCategory {
  return category === 'holiday' || category === 'break'
}

/** The dates the form covers, and the ones it keeps as they are. */
export function splitCalendar<T extends Pick<AcademicEvent, 'category' | 'courseId'>>(
  events: T[],
): { single: Partial<Record<SingleCategory, T>>; breaks: T[]; kept: T[] } {
  const single: Partial<Record<SingleCategory, T>> = {}
  const breaks: T[] = []
  const kept: T[] = []
  for (const event of events) {
    const category = event.category as SingleCategory
    if (event.courseId) kept.push(event)
    else if (SINGLE_CATEGORIES.includes(category) && !single[category]) single[category] = event
    else if (isBreakCategory(event.category)) breaks.push(event)
    else kept.push(event)
  }
  return { single, breaks, kept }
}

const EMPTY_PERIOD: PeriodValues = { precision: 'none', date: '', start: '', end: '', week: '', month: '' }

/** The first day of teaching week 1: the week of classes start, else of the semester start, else `fallback`. */
export function formWeekOne(values: Pick<SemesterDatesValues, 'start' | 'classesStart'>, fallback: Date): Date {
  const anchor = isDateOnly(values.classesStart) ? values.classesStart : isDateOnly(values.start) ? values.start : null
  return anchor ? startOfWeek(parseDateOnly(anchor)) : fallback
}

function periodFrom(event: AcademicEvent | undefined, weekOne: Date): PeriodValues {
  if (!event) return EMPTY_PERIOD
  const { precision, date, start, end, week, month } = toFormValues(event, weekOne)
  return { precision, date, start, end, week, month }
}

let breakKey = 0
/** A new, empty holiday or break row. */
export function newBreak(): BreakValues {
  breakKey += 1
  return { key: `new-${breakKey}`, title: '', category: 'break', start: '', end: '' }
}

/**
 * The form's starting values: from the saved calendar (null: none yet) and the profile's semester name.
 * `fallbackWeekOne`: teaching week 1 when the calendar has no start (from the student's current week).
 */
export function semesterDatesValues(calendar: AcademicCalendar | null, semester: string, fallbackWeekOne: Date): SemesterDatesValues {
  const { single, breaks } = splitCalendar(calendar?.events ?? [])
  const start = single.semester_start?.start ?? ''
  const classesStart = single.classes_start?.start ?? ''
  const weekOne = formWeekOne({ start, classesStart }, fallbackWeekOne)
  return {
    semester: calendar?.semester || semester,
    start,
    end: single.semester_end ? eventEnd(single.semester_end) : '',
    classesStart,
    classesEndKind: single.classes_end ? 'date' : 'none',
    teachingWeeks: '',
    classesEnd: single.classes_end ? eventEnd(single.classes_end) : '',
    midterm: periodFrom(single.midterm_period, weekOne),
    final: periodFrom(single.final_period, weekOne),
    breaks: breaks.map((event) => ({
      key: event.id,
      title: event.title,
      category: event.category as BreakCategory,
      start: event.start,
      end: event.end && event.end !== event.start ? event.end : '',
    })),
  }
}

/**
 * A period switched to `precision`: a week or month still empty gets a first choice, so its list
 * never shows a value that isn't selected (week 1; the month of the semester's end, else of `today`).
 */
export function withPrecision(period: PeriodValues, precision: PeriodPrecision, semesterEnd: string, today: Date): PeriodValues {
  const next = { ...period, precision }
  if (precision === 'week' && !next.week) next.week = '1'
  if (precision === 'month' && !next.month) next.month = (isDateOnly(semesterEnd) ? semesterEnd : toDateOnly(today)).slice(0, 7)
  return next
}

/** The last day of classes after `weeks` teaching weeks. */
export function classesEndAfterWeeks(weeks: number, weekOne: Date): string {
  return teachingWeekBounds(weeks, weekOne).end
}

function isWholeWeeks(value: string): boolean {
  const weeks = Number(value)
  return /^\d+$/.test(value.trim()) && weeks >= 1 && weeks <= TEACHING_WEEKS_MAX
}

function asEventForm(period: PeriodValues, category: AcademicEventCategory): EventFormValues {
  const { precision, ...dates } = period
  return { title: ACADEMIC_CATEGORY_LABEL[category], category, precision: precision === 'none' ? 'day' : precision, ...dates, courseId: '', note: '' }
}

function within(first: string, last: string, start: string, end: string): boolean {
  return first >= start && last <= end
}

function overlaps(first: string, last: string, start: string, end: string): boolean {
  return first <= end && last >= start
}

/** "Choose a day from 1 Feb to 20 Jun." */
function semesterSpan(start: string, end: string): string {
  return `from ${dayMonth(parseDateOnly(start))} to ${dayMonth(parseDateOnly(end))}`
}

/** The form's errors (empty when it can be saved). Field keys match the field ids' suffixes. */
export function validateSemesterDates(values: SemesterDatesValues, fallbackWeekOne: Date): SemesterDatesErrors {
  const errors: SemesterDatesErrors = {}
  const semester = values.semester.trim()
  if (!semester) errors.semester = 'Enter the semester’s name, e.g. “Fall 2026”.'
  else if (semester.length > SEMESTER_MAX_LENGTH) errors.semester = `Keep the name under ${SEMESTER_MAX_LENGTH} characters.`

  if (!isDateOnly(values.start)) errors.start = 'Choose the first day of the semester.'
  if (!isDateOnly(values.end)) errors.end = 'Choose the last day of the semester.'
  else if (isDateOnly(values.start) && values.end <= values.start) errors.end = 'The semester has to end after it starts.'
  const span = !errors.start && !errors.end ? { start: values.start, end: values.end } : null
  const inside = span ? `Choose a day ${semesterSpan(span.start, span.end)}.` : ''

  if (values.classesStart && span && !within(values.classesStart, values.classesStart, span.start, span.end)) {
    errors.classesStart = inside
  }

  const weekOne = formWeekOne(values, fallbackWeekOne)
  const classesFrom = values.classesStart || values.start
  if (values.classesEndKind === 'weeks') {
    if (!isWholeWeeks(values.teachingWeeks)) errors.teachingWeeks = `Enter 1 to ${TEACHING_WEEKS_MAX} weeks.`
    else if (span && classesEndAfterWeeks(Number(values.teachingWeeks), weekOne) > span.end) {
      errors.teachingWeeks = `That runs past the semester’s last day (${dayMonth(parseDateOnly(span.end))}).`
    }
  } else if (values.classesEndKind === 'date') {
    if (!isDateOnly(values.classesEnd)) errors.classesEnd = 'Choose the last day of classes.'
    else if (span && !within(values.classesEnd, values.classesEnd, span.start, span.end)) errors.classesEnd = inside
    else if (isDateOnly(classesFrom) && values.classesEnd < classesFrom) errors.classesEnd = 'Classes can’t end before they start.'
  }

  const periods = [
    ['midterm', values.midterm, 'midterm_period', 'The midterms have to fall within the semester.'],
    ['final', values.final, 'final_period', 'The final exams have to fall within the semester.'],
  ] as const
  for (const [name, period, category, outside] of periods) {
    if (period.precision === 'none') continue
    const form = asEventForm(period, category)
    const found = validateEventForm(form)
    for (const [field, message] of Object.entries(found)) if (field !== 'title') errors[`${name}-${field}`] = message
    if (Object.keys(found).length > 0 || !span) continue
    const dates = eventFromForm(form, weekOne)
    const last = eventEnd(dates)
    // Exact dates lie inside the semester; a week or a month only has to touch it
    const ok = period.precision === 'week' || period.precision === 'month' ? overlaps(dates.start, last, span.start, span.end) : within(dates.start, last, span.start, span.end)
    if (!ok) errors[`${name}-${{ day: 'date', range: 'start', week: 'week', month: 'month' }[period.precision]}`] = outside
  }

  for (const row of values.breaks) {
    const id = `break-${row.key}`
    const title = row.title.trim()
    if (!title) errors[`${id}-title`] = 'Enter a name, e.g. “Winter break”.'
    else if (title.length > TITLE_MAX_LENGTH) errors[`${id}-title`] = `Keep the name under ${TITLE_MAX_LENGTH} characters.`
    if (!isDateOnly(row.start)) {
      errors[`${id}-start`] = 'Choose the first day.'
      continue
    }
    if (row.end && !isDateOnly(row.end)) errors[`${id}-end`] = 'Choose the last day, or leave it empty for one day.'
    else if (row.end && row.end < row.start) errors[`${id}-end`] = 'The last day can’t be before the first day.'
    else if (span && !within(row.start, row.end || row.start, span.start, span.end)) {
      errors[row.start < span.start || row.start > span.end ? `${id}-start` : `${id}-end`] =
        `Breaks and holidays fall within the semester (${semesterSpan(span.start, span.end)}).`
    }
  }
  return errors
}

type EventDates = Omit<NewAcademicEvent, 'source' | 'confidence' | 'originalText'>

function dayEvent(category: AcademicEventCategory, start: string, title = ACADEMIC_CATEGORY_LABEL[category]): EventDates {
  return { title, category, start, precision: 'day' }
}

/** The records the values describe (call after `validateSemesterDates` found no errors). */
export function semesterDateEvents(values: SemesterDatesValues, fallbackWeekOne: Date, titles: Partial<Record<SingleCategory, string>> = {}): EventDates[] {
  const weekOne = formWeekOne(values, fallbackWeekOne)
  const events: EventDates[] = [dayEvent('semester_start', values.start, titles.semester_start), dayEvent('semester_end', values.end, titles.semester_end)]
  if (values.classesStart) events.push(dayEvent('classes_start', values.classesStart, titles.classes_start))
  if (values.classesEndKind === 'weeks') events.push(dayEvent('classes_end', classesEndAfterWeeks(Number(values.teachingWeeks), weekOne), titles.classes_end))
  if (values.classesEndKind === 'date') events.push(dayEvent('classes_end', values.classesEnd, titles.classes_end))
  for (const [period, category] of [
    [values.midterm, 'midterm_period'],
    [values.final, 'final_period'],
  ] as const) {
    if (period.precision === 'none') continue
    const dates = eventFromForm(asEventForm(period, category), weekOne)
    events.push({ ...dates, title: titles[category] ?? dates.title })
  }
  for (const row of values.breaks) {
    const end = row.end && row.end !== row.start ? row.end : ''
    events.push({ title: row.title.trim(), category: row.category, start: row.start, ...(end ? { end, precision: 'range' as const } : { precision: 'day' as const }) })
  }
  return events
}

function sameDates(a: Pick<AcademicEvent, 'category' | 'title' | 'start' | 'end' | 'precision'>, b: typeof a): boolean {
  return a.category === b.category && a.title === b.title && a.start === b.start && eventEnd(a) === eventEnd(b) && a.precision === b.precision
}

function withoutId({ id: _id, ...event }: AcademicEvent): NewAcademicEvent {
  return event
}

/**
 * The whole calendar to save: the form's dates and every date it doesn't cover from `existing`.
 * A date the student left as it was keeps its saved record (its source, note and original text);
 * a new or changed one is the student's.
 */
export function calendarFromSemesterDates(values: SemesterDatesValues, existing: AcademicEvent[], fallbackWeekOne: Date): NewAcademicEvent[] {
  const { single, breaks, kept } = splitCalendar(existing)
  const owned = [...Object.values(single), ...breaks]
  const titles = Object.fromEntries(Object.entries(single).map(([category, event]) => [category, event.title]))
  const unused = new Set(owned)
  const events = semesterDateEvents(values, fallbackWeekOne, titles).map((event): NewAcademicEvent => {
    const same = [...unused].find((saved) => sameDates(saved, event))
    if (!same) return { ...event, source: 'student' }
    unused.delete(same)
    return withoutId(same)
  })
  return sortEvents([...events, ...kept.map(withoutId)])
}

/** How many saved dates the form doesn't cover (they stay when it saves). */
export function keptDateCount(events: AcademicEvent[]): number {
  return splitCalendar(events).kept.length
}

