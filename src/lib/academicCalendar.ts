/**
 * Academic calendar rules (D-037), shared by the Semester calendar, the import review, the Study
 * Planner, the Overview and search. Pure functions only.
 *
 * Planning rules for later phases:
 * - A period's **earliest possible date** is its `start` (`earliestDate`): preparation for a
 *   midterm or final period must be finished before it, even when only the month is known.
 * - An exact exam (the `Exam` type) inside a period overrides the vague window for its course
 *   (`examWindow`).
 */
import {
  Ban,
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  CalendarX,
  Flag,
  GraduationCap,
  TreePalm,
  PenLine,
  Repeat,
  Sun,
  type LucideIcon,
} from 'lucide-react'
import { addDays, calendarDaysBetween, dateAt, dayParts, formatDateRange, formatDateWith, formatRelativeTime, formatShortDate, startOfDay, startOfWeek, toDateInputValue } from '@/lib/dates'
import type {
  AcademicCalendar,
  AcademicEvent,
  AcademicEventCategory,
  DateOnlyString,
  DatePrecision,
  Exam,
  ExamType,
  ID,
} from '@/types'


// ── Labels ───────────────────────────────────────────────────────────

export const ACADEMIC_CATEGORY_LABEL: Record<AcademicEventCategory, string> = {
  semester_start: 'Semester starts',
  semester_end: 'Semester ends',
  classes_start: 'Classes start',
  classes_end: 'Classes end',
  holiday: 'Holiday',
  break: 'Break',
  registration: 'Registration',
  add_drop: 'Add/drop deadline',
  withdrawal_deadline: 'Withdrawal deadline',
  midterm_period: 'Midterm exams',
  final_period: 'Final exams',
  exam_day: 'Exam day',
  other: 'Other',
}

/** Short labels for tight spaces (the Overview's week timeline); `other` uses the event's title. */
export const ACADEMIC_CATEGORY_SHORT_LABEL: Record<Exclude<AcademicEventCategory, 'other'>, string> = {
  semester_start: 'Semester starts',
  semester_end: 'Semester ends',
  classes_start: 'Classes start',
  classes_end: 'Classes end',
  holiday: 'Holiday',
  break: 'Break',
  registration: 'Registration',
  add_drop: 'Add/drop',
  withdrawal_deadline: 'Withdrawal',
  midterm_period: 'Midterms',
  final_period: 'Finals',
  exam_day: 'Exam',
}

/** "Midterms", "Holiday", … or the title for "Other". */
export function shortEventLabel(event: Pick<AcademicEvent, 'category' | 'title'>): string {
  return event.category === 'other' ? event.title : ACADEMIC_CATEGORY_SHORT_LABEL[event.category]
}

/** Categories in the order the category pickers list them. */
export const ACADEMIC_CATEGORIES = Object.keys(ACADEMIC_CATEGORY_LABEL) as AcademicEventCategory[]

export const ACADEMIC_CATEGORY_ICON: Record<AcademicEventCategory, LucideIcon> = {
  semester_start: Flag,
  semester_end: CalendarCheck,
  classes_start: CalendarClock,
  classes_end: CalendarX,
  holiday: Sun,
  break: TreePalm,
  registration: PenLine,
  add_drop: Repeat,
  withdrawal_deadline: Ban,
  midterm_period: GraduationCap,
  final_period: GraduationCap,
  exam_day: GraduationCap,
  other: CalendarRange,
}

export const PRECISION_LABEL: Record<DatePrecision, string> = {
  day: 'Exact day',
  range: 'Date range',
  week: 'Week',
  month: 'Month only',
}

export const PRECISIONS: DatePrecision[] = ['day', 'range', 'week', 'month']

/** Exam periods and exam days (shown with a graduation cap). */
export function isExamCategory(category: AcademicEventCategory): boolean {
  return category === 'midterm_period' || category === 'final_period' || category === 'exam_day'
}

/** Holidays and breaks: no classes (the planner tints them and skips class blocks). */
export function isNonTeachingCategory(category: AcademicEventCategory): boolean {
  return category === 'holiday' || category === 'break'
}

/** Week or month precision: the real dates are still to be announced. */
export function isVague(event: Pick<AcademicEvent, 'precision'>): boolean {
  return event.precision === 'week' || event.precision === 'month'
}

// ── Date-only values ("YYYY-MM-DD") ───────────────────────────────────

export function toDateOnly(date: Date): DateOnlyString {
  return toDateInputValue(date)
}

/** "2026-11-02" → midnight of that day in the student's zone (a date-only value never shifts a day). */
export function parseDateOnly(value: DateOnlyString): Date {
  const [year, month, day] = value.split('-').map(Number)
  return dateAt(year, month - 1, day)
}

export function isDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = parseDateOnly(value)
  return toDateOnly(date) === value
}

/** Last day of an event (inclusive). */
export function eventEnd(event: Pick<AcademicEvent, 'start' | 'end'>): DateOnlyString {
  return event.end && event.end > event.start ? event.end : event.start
}

/** The last day of classes and of the semester, from the semester calendar (null when it doesn't have them). */
export function classesWindow(events: Pick<AcademicEvent, 'category' | 'start' | 'end'>[]): { classesEnd: Date | null; semesterEnd: Date | null } {
  const last = (category: AcademicEvent['category']) => {
    const event = events.find((item) => item.category === category)
    return event ? parseDateOnly(eventEnd(event)) : null
  }
  return { classesEnd: last('classes_end'), semesterEnd: last('semester_end') }
}

/** A period's earliest possible date: planning must finish before it (D-037). */
export function earliestDate(event: Pick<AcademicEvent, 'start'>): Date {
  return parseDateOnly(event.start)
}

/** First and last day of the month containing `date`. */
export function monthBounds(year: number, monthIndex: number): { start: DateOnlyString; end: DateOnlyString } {
  return { start: toDateOnly(dateAt(year, monthIndex, 1)), end: toDateOnly(dateAt(year, monthIndex + 1, 0)) }
}

// ── Teaching weeks ────────────────────────────────────────────────────

/**
 * The first day (the student's week start, D-069) of teaching week 1: the week that contains the
 * calendar's "classes start" (else "semester starts") date,
 * otherwise from the student's current week number.
 */
export function teachingWeekOne(
  events: Pick<AcademicEvent, 'category' | 'start'>[],
  fallback?: { currentWeek: number; now: Date },
): Date | null {
  const anchor =
    events.find((event) => event.category === 'classes_start') ?? events.find((event) => event.category === 'semester_start')
  if (anchor) return startOfWeek(parseDateOnly(anchor.start))
  if (fallback) return addDays(startOfWeek(fallback.now), -(fallback.currentWeek - 1) * 7)
  return null
}

/**
 * The seven days of teaching week `week` (1-based), from the student's week start. `weekOne` may be
 * any day of week 1 (a stored `teaching_week_one` is a Monday), so it is moved to its week's start.
 */
export function teachingWeekBounds(week: number, weekOne: Date): { start: DateOnlyString; end: DateOnlyString } {
  const first = addDays(startOfWeek(weekOne), (week - 1) * 7)
  return { start: toDateOnly(first), end: toDateOnly(addDays(first, 6)) }
}

/** Teaching week number of `date` (1-based; 0 or less = before week 1). `weekOne`: any day of week 1. */
export function teachingWeekNumber(date: Date, weekOne: Date): number {
  return Math.floor(calendarDaysBetween(startOfWeek(weekOne), startOfWeek(date)) / 7) + 1
}

// ── Display text ──────────────────────────────────────────────────────

/** "18 Dec", with the year when it isn't `now`'s. */
function sourceDate(value: string, now: Date): string {
  const sameYear = dayParts(new Date(value)).year === dayParts(now).year
  return formatDateWith(value, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

/**
 * Where the calendar came from (Settings, D-070): "calendar.pdf, uploaded 2 h ago"; once a date was
 * edited by hand "calendar.pdf, uploaded 12 Dec · edited 18 Dec"; typed in by hand "Entered by you,
 * 18 Dec"; a calendar from before edits were recorded "Added by you".
 */
export function calendarSourceText(calendar: Pick<AcademicCalendar, 'uploadedAt' | 'fileName' | 'editedAt'>, now: Date): string {
  if (!calendar.uploadedAt) return calendar.editedAt ? `Entered by you, ${sourceDate(calendar.editedAt, now)}` : 'Added by you'
  let uploaded: string
  if (calendar.editedAt) {
    uploaded = `uploaded ${sourceDate(calendar.uploadedAt, now)} · edited ${sourceDate(calendar.editedAt, now)}`
  } else {
    const when = formatRelativeTime(calendar.uploadedAt, now)
    // "Just now", "5 min ago", "2 h ago", "Yesterday", "3 days ago" read as they are; a date gets "on"
    const relative = /^(\d|Just now|Yesterday)/.test(when)
    uploaded = `uploaded ${relative ? when.toLowerCase() : `on ${when}`}`
  }
  return calendar.fileName ? `${calendar.fileName}, ${uploaded}` : uploaded.charAt(0).toUpperCase() + uploaded.slice(1)
}

/** "4 Jan" */
export function dayMonth(date: Date): string {
  return formatDateWith(date, { day: 'numeric', month: 'short' })
}

/** "16 – 22 Nov", "28 Dec – 3 Jan": the locale's own range format (en-GB puts thin spaces around the dash). */
export function rangeText(start: Date, end: Date): string {
  return formatDateRange(start, end, { day: 'numeric', month: 'short' })
}

/**
 * When an event happens, for lists and details:
 * "Fri 18 Dec", "28 Dec – 3 Jan", "Week 8 · 16–22 Nov (dates TBA)", "January (dates TBA)".
 * `year` adds the year to days and ranges ("Mon 28 Sep 2026", for the import review).
 */
export function eventDateText(
  event: Pick<AcademicEvent, 'start' | 'end' | 'precision'>,
  weekOne?: Date | null,
  options: { year?: boolean } = {},
): string {
  const start = parseDateOnly(event.start)
  const end = parseDateOnly(eventEnd(event))
  const year = options.year ? ` ${dayParts(end).year}` : ''
  switch (event.precision) {
    case 'day':
      return `${formatShortDate(start)}${year}`
    case 'range':
      return `${rangeText(start, end)}${year}`
    case 'month':
      return `${formatDateWith(start, { month: 'long' })} (dates TBA)`
    case 'week': {
      const week = weekOne ? teachingWeekNumber(start, weekOne) : 0
      return `${week > 0 ? `Week ${week} · ` : 'Week of '}${rangeText(start, end)} (dates TBA)`
    }
  }
}

/** Accessible name of a date on a calendar: "Final exams, January (dates TBA)". */
export function eventLabel(event: Pick<AcademicEvent, 'title' | 'start' | 'end' | 'precision'>, weekOne?: Date | null): string {
  return `${event.title}, ${eventDateText(event, weekOne)}`
}

export type EventTiming = 'upcoming' | 'ongoing' | 'past'

/** Whether an event is still ahead, running today or over, and the calendar days until it starts. */
export function eventTiming(event: Pick<AcademicEvent, 'start' | 'end'>, now: Date): { timing: EventTiming; daysUntil: number; daysLeft: number } {
  const daysUntil = calendarDaysBetween(now, parseDateOnly(event.start))
  const daysLeft = calendarDaysBetween(now, parseDateOnly(eventEnd(event)))
  const timing: EventTiming = daysUntil > 0 ? 'upcoming' : daysLeft >= 0 ? 'ongoing' : 'past'
  return { timing, daysUntil, daysLeft }
}

/** Vague dates: "~3 weeks" when far away; closer than two weeks the start is near enough to count in days. */
function approximate(days: number): string {
  if (days >= 14) return `~${Math.round(days / 7)} weeks`
  return `${days} ${days === 1 ? 'day' : 'days'}`
}

/**
 * Countdown for lists: "today", "tomorrow", "in 5 days", "starts in 3 weeks", "starts in ~3 weeks"
 * (vague dates are approximate), "in progress", "ends today", "ended".
 */
export function countdownText(event: Pick<AcademicEvent, 'start' | 'end' | 'precision'>, now: Date): string {
  const { timing, daysUntil, daysLeft } = eventTiming(event, now)
  const multiDay = eventEnd(event) !== event.start
  if (timing === 'past') return 'ended'
  if (timing === 'ongoing') {
    if (!multiDay) return 'today'
    return daysLeft === 0 ? 'ends today' : 'in progress'
  }
  const prefix = multiDay ? 'starts ' : ''
  if (daysUntil === 1) return multiDay ? 'starts tomorrow' : 'tomorrow'
  if (isVague(event)) return `${prefix}in ${approximate(daysUntil)}`
  if (daysUntil >= 14) return `${prefix}in ${Math.round(daysUntil / 7)} weeks`
  return `${prefix}in ${daysUntil} days`
}

/** Amber only when something starts today or tomorrow (colour budget, D-032); otherwise ink. */
export function eventStartsSoon(event: Pick<AcademicEvent, 'start' | 'end'>, now: Date): boolean {
  const { daysUntil } = eventTiming(event, now)
  return daysUntil === 0 || daysUntil === 1
}

// ── Lists ─────────────────────────────────────────────────────────────

/** Earliest first; longer periods before single days that start the same day. */
export function sortEvents<T extends Pick<AcademicEvent, 'start' | 'end' | 'title'>>(events: T[]): T[] {
  return [...events].sort(
    (a, b) => a.start.localeCompare(b.start) || eventEnd(b).localeCompare(eventEnd(a)) || a.title.localeCompare(b.title),
  )
}

/** Changing or deleting a date that isn't there any more (both data sources). */
export const ACADEMIC_EVENT_GONE = 'This date no longer exists. It may have been removed.'

/** Events that haven't ended yet (running or ahead), earliest first. */
export function upcomingEvents(events: AcademicEvent[], now: Date): AcademicEvent[] {
  const today = toDateOnly(startOfDay(now))
  return sortEvents(events.filter((event) => eventEnd(event) >= today))
}

/**
 * The next exam period or exam day that hasn't ended (running or ahead), or null. The Overview's
 * "Next exam" falls back to it when there is no exact exam ahead.
 */
export function nextExamPeriod(events: AcademicEvent[], now: Date): AcademicEvent | null {
  return upcomingEvents(events, now).find((event) => isExamCategory(event.category)) ?? null
}

/** Events touching any day from `from` to `to` (inclusive). */
export function eventsBetween<T extends Pick<AcademicEvent, 'start' | 'end'>>(events: T[], from: Date, to: Date): T[] {
  const first = toDateOnly(from)
  const last = toDateOnly(to)
  return events.filter((event) => event.start <= last && eventEnd(event) >= first)
}

/** "December 2026" groups, in date order. */
export function groupByMonth<T extends Pick<AcademicEvent, 'start' | 'end' | 'title'>>(events: T[]): { key: string; label: string; events: T[] }[] {
  const groups = new Map<string, { key: string; label: string; events: T[] }>()
  for (const event of sortEvents(events)) {
    const key = event.start.slice(0, 7)
    const label = formatDateWith(parseDateOnly(event.start), { month: 'long', year: 'numeric' })
    if (!groups.has(key)) groups.set(key, { key, label, events: [] })
    groups.get(key)!.events.push(event)
  }
  return [...groups.values()]
}

// ── Bands (multi-day events across a week row) ───────────────────────

export interface EventBand<T> {
  event: T
  /** 0-based first and last column (day) of the band in this row. */
  startColumn: number
  endColumn: number
  /** Row inside the week, from the top. */
  lane: number
  /** The event started before / continues after this row. */
  continuesBefore: boolean
  continuesAfter: boolean
}

/**
 * Places the events that touch `days` (one week row, from the student's week start) as bands in as few lanes as
 * possible: earlier and longer events get the upper lanes.
 */
export function layoutBands<T extends Pick<AcademicEvent, 'start' | 'end' | 'title'>>(events: T[], days: Date[]): EventBand<T>[] {
  const keys = days.map((day) => toDateOnly(day))
  const first = keys[0]
  const last = keys[keys.length - 1]
  const lanesEnd: number[] = []
  const bands: EventBand<T>[] = []
  for (const event of sortEvents(events)) {
    const end = eventEnd(event)
    if (event.start > last || end < first) continue
    const startColumn = event.start < first ? 0 : keys.indexOf(event.start)
    const endColumn = end > last ? keys.length - 1 : keys.indexOf(end)
    let lane = lanesEnd.findIndex((taken) => taken < startColumn)
    if (lane === -1) lane = lanesEnd.length
    lanesEnd[lane] = endColumn
    bands.push({ event, startColumn, endColumn, lane, continuesBefore: event.start < first, continuesAfter: end > last })
  }
  return bands
}

/** The weeks (rows of 7 days from the student's week start, D-069) a month view shows for `year`/`monthIndex`. */
export function monthWeeks(year: number, monthIndex: number): Date[][] {
  const first = startOfWeek(dateAt(year, monthIndex, 1))
  const lastDay = dateAt(year, monthIndex + 1, 0)
  const weeks: Date[][] = []
  for (let weekStart = first; weekStart <= lastDay; weekStart = addDays(weekStart, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)))
  }
  return weeks
}

// ── Exams vs exam periods (for phase 3) ──────────────────────────────

export type ExamWindow =
  | { kind: 'exact'; exam: Exam }
  | { kind: 'period'; event: AcademicEvent }

/**
 * When a course's midterm or final happens: its exact exam if there is one, otherwise the
 * calendar's midterm/final period (whose `start` is the earliest possible date). null if neither.
 */
export function examWindow(
  courseId: ID,
  type: Extract<ExamType, 'midterm' | 'final'>,
  events: AcademicEvent[],
  exams: Exam[],
): ExamWindow | null {
  const exam = exams.filter((candidate) => candidate.courseId === courseId && candidate.type === type).sort((a, b) => a.date.localeCompare(b.date))[0]
  if (exam) return { kind: 'exact', exam }
  const category: AcademicEventCategory = type === 'midterm' ? 'midterm_period' : 'final_period'
  const period = sortEvents(events.filter((event) => event.category === category && (!event.courseId || event.courseId === courseId)))[0]
  return period ? { kind: 'period', event: period } : null
}
