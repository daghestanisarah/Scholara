/**
 * Add / Edit Study Session form: values, validation and conversion to service input.
 * Pure functions, so the rules are easy to read and test.
 */
import { formatDuration, toDateInputValue } from '@/lib/dates'
import type { NewStudySessionInput } from '@/services/studySessionService'
import { formatShortDate } from '@/lib/dates'
import { sortWeekdays, weekdayOf } from '@/lib/sessionSeries'
import type { ID, RelatedItem, RepeatRule, StudySession, StudySessionType, Weekday } from '@/types'
import { defaultSessionMinutes, refKey, type PlannerItem } from './plannerSelectors'
import {
  atMinutes,
  durationMinutes,
  MAX_SESSION_MINUTES,
  MIN_SESSION_MINUTES,
  MINUTES_PER_DAY,
  minutesOfDay,
} from './plannerTime'

export interface SessionFormValues {
  courseId: ID | ''
  /** `refKey` of the linked item, or '' for a topic that isn't linked to anything. */
  itemKey: string
  title: string
  /** "YYYY-MM-DD" */
  date: string
  /** "HH:mm" */
  startTime: string
  /** Minutes, as a string (select value). */
  duration: string
  notes: string
  /** "none", or the repeat interval in weeks ("1" every week, "2" every 2 weeks), D-048. */
  repeat: 'none' | '1' | '2'
  /** The days it repeats on (empty until repeating is turned on). */
  weekdays: Weekday[]
  /** "YYYY-MM-DD", the last day (inclusive). */
  until: string
  skipNoClassDays: boolean
}

/** The repeat fields of a session that doesn't repeat. */
const NO_REPEAT = { repeat: 'none', weekdays: [], until: '', skipNoClassDays: true } as const

export type SessionFormErrors = Partial<Record<keyof SessionFormValues, string>>

export const SESSION_TITLE_MAX_LENGTH = 120
export const SESSION_NOTES_MAX_LENGTH = 500

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function toTimeInputValue(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

/** Prefill for a new session: from a clicked slot and/or a "To Schedule" item. */
export function newSessionValues(prefill: { day?: Date; startMinutes?: number; item?: PlannerItem }): SessionFormValues {
  const { day, startMinutes, item } = prefill
  return {
    courseId: item?.courseId ?? '',
    itemKey: item?.key ?? '',
    title: item?.sessionTitle ?? '',
    date: day ? toDateInputValue(day) : '',
    startTime: startMinutes !== undefined ? toTimeInputValue(startMinutes) : '',
    duration: String(defaultSessionMinutes(item)),
    notes: '',
    ...NO_REPEAT,
    weekdays: [],
  }
}

/** Current values of an existing session. */
export function sessionToValues(session: StudySession): SessionFormValues {
  return {
    courseId: session.courseId,
    itemKey: session.relatedTo ? refKey(session.relatedTo) : '',
    title: session.title,
    date: toDateInputValue(new Date(session.start)),
    startTime: toTimeInputValue(minutesOfDay(session.start)),
    duration: String(durationMinutes(session)),
    notes: session.notes ?? '',
    ...(session.repeat
      ? {
          repeat: String(session.repeat.rule.interval) as '1' | '2',
          weekdays: [...session.repeat.rule.weekdays],
          until: session.repeat.rule.until,
          skipNoClassDays: session.repeat.rule.skipNoClassDays,
        }
      : { ...NO_REPEAT, weekdays: [] }),
  }
}

/** The repeat rule the values describe, or null when the session doesn't repeat (or the values aren't valid yet). */
export function valuesToRule(values: SessionFormValues): RepeatRule | null {
  if (values.repeat === 'none' || values.weekdays.length === 0 || !parseDateInput(values.until)) return null
  return { interval: values.repeat === '2' ? 2 : 1, weekdays: sortWeekdays(values.weekdays), until: values.until, skipNoClassDays: values.skipNoClassDays }
}

/** Whether two rules repeat the same way. */
export function sameRule(a: RepeatRule | null | undefined, b: RepeatRule | null | undefined): boolean {
  if (!a || !b) return a === b
  return a.interval === b.interval && a.until === b.until && a.skipNoClassDays === b.skipNoClassDays && sortWeekdays(a.weekdays).join() === sortWeekdays(b.weekdays).join()
}

/** Turning repeating on: the session's own weekday and the default end, unless already set. */
export function startRepeating(values: SessionFormValues, interval: '1' | '2', defaultUntil: (first: Date) => string): SessionFormValues {
  const day = parseDateInput(values.date) ?? new Date()
  return {
    ...values,
    repeat: interval,
    weekdays: values.weekdays.length > 0 ? values.weekdays : [weekdayOf(day)],
    until: values.until || defaultUntil(day),
  }
}

/** A new date moves a single repeat day along with it ("Every Monday" → "Every Tuesday"). */
export function withDate(values: SessionFormValues, date: string): SessionFormValues {
  const before = parseDateInput(values.date)
  const after = parseDateInput(date)
  const followsDay = before && after && values.weekdays.length === 1 && values.weekdays[0] === weekdayOf(before)
  return { ...values, date, weekdays: followsDay ? [weekdayOf(after)] : values.weekdays }
}

/** "2026-12-03" → local midnight of that day, or null if it isn't a real date. */
function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [, year, month, day] = match.map(Number)
  const date = new Date(year, month - 1, day)
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null
}

/** "18:30" → 1110, or null if it isn't a valid time. */
function parseTimeInput(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null
  const [hours, minutes] = [Number(match[1]), Number(match[2])]
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null
}

/** Start and end of valid values, or null. */
export function valuesToTimes(values: SessionFormValues): { start: Date; end: Date } | null {
  const day = parseDateInput(values.date)
  const startMinutes = parseTimeInput(values.startTime)
  const duration = Number(values.duration)
  if (!day || startMinutes === null || !Number.isFinite(duration)) return null
  return { start: atMinutes(day, startMinutes), end: atMinutes(day, startMinutes + duration) }
}

/**
 * Returns an error per invalid field (empty object = valid).
 * A session may not START in the past, unless it is an existing session whose
 * start time isn't being changed, or one already marked completed (a correction).
 */
export function validateSessionForm(
  values: SessionFormValues,
  now: Date,
  original?: StudySession,
  /** The latest "Until" (one semester, D-048). */
  maxUntil?: string,
): SessionFormErrors {
  const errors: SessionFormErrors = {}
  const title = values.title.trim()

  if (!values.courseId) errors.courseId = 'Choose a course.'
  if (!title) errors.title = 'Enter what you’ll study.'
  else if (title.length > SESSION_TITLE_MAX_LENGTH) {
    errors.title = `Keep the topic under ${SESSION_TITLE_MAX_LENGTH} characters.`
  }

  const day = parseDateInput(values.date)
  if (!values.date) errors.date = 'Choose a date.'
  else if (!day) errors.date = 'Enter a valid date.'

  const startMinutes = parseTimeInput(values.startTime)
  if (!values.startTime) errors.startTime = 'Choose a start time.'
  else if (startMinutes === null) errors.startTime = 'Enter a valid time.'

  const duration = Number(values.duration)
  if (!values.duration || !Number.isInteger(duration)) errors.duration = 'Choose a duration.'
  else if (duration < MIN_SESSION_MINUTES || duration > MAX_SESSION_MINUTES) {
    errors.duration = `Choose between ${formatDuration(MIN_SESSION_MINUTES)} and ${formatDuration(MAX_SESSION_MINUTES)}.`
  }

  if (day && startMinutes !== null && !errors.duration) {
    if (startMinutes + duration > MINUTES_PER_DAY) {
      errors.duration = 'The session must end by midnight.'
    } else {
      const start = atMinutes(day, startMinutes)
      const startChanged = !original || start.getTime() !== new Date(original.start).getTime()
      if (startChanged && original?.status !== 'completed' && start < now) {
        errors.startTime = 'Choose a start time that isn’t in the past.'
      }
    }
  }

  if (values.notes.trim().length > SESSION_NOTES_MAX_LENGTH) {
    errors.notes = `Keep the notes under ${SESSION_NOTES_MAX_LENGTH} characters.`
  }

  if (values.repeat !== 'none') {
    if (values.weekdays.length === 0) errors.weekdays = 'Choose at least one day.'
    const until = parseDateInput(values.until)
    if (!values.until) errors.until = 'Choose the last day.'
    else if (!until) errors.until = 'Enter a valid date.'
    else if (day && until < day) errors.until = 'Choose a day on or after the date.'
    else if (maxUntil && values.until > maxUntil) errors.until = `Choose a day by ${formatShortDate(parseDateInput(maxUntil) ?? until)} (one semester at most).`
  }
  return errors
}

/**
 * Converts valid values into a session. The linked item decides the session type;
 * without one, an edited session keeps its type and a new one is "other".
 */
export function valuesToSessionInput(
  values: SessionFormValues,
  items: PlannerItem[],
  original?: StudySession,
): NewStudySessionInput {
  const times = valuesToTimes(values)
  if (!values.courseId || !times) throw new Error('valuesToSessionInput called with invalid values')

  const item = items.find((candidate) => candidate.key === values.itemKey)
  const keepsOriginalLink = Boolean(original?.relatedTo && values.itemKey === refKey(original.relatedTo))
  const relatedTo: RelatedItem | undefined = item?.ref ?? (keepsOriginalLink ? original?.relatedTo : undefined)
  let type: StudySessionType = 'other'
  if (item) type = item.sessionType
  else if (original && (keepsOriginalLink || !original.relatedTo)) type = original.type

  return {
    courseId: values.courseId,
    title: values.title.trim(),
    type,
    start: times.start.toISOString(),
    end: times.end.toISOString(),
    relatedTo,
    notes: values.notes.trim() || undefined,
  }
}
