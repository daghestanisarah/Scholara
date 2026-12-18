/**
 * Date helpers for display and derived values (days remaining, "today", etc.).
 * All calculations use the student's time zone (`lib/timeZone`, D-068), never the device's: a day,
 * an hour or a weekday is read with `dayParts`, and a wall-clock time becomes a `Date` with `dateAt`.
 * Display goes through `Intl` with the browser's locale (day/month order, 12 or 24 hours).
 */
import type { ISODateString } from '@/types'
import { getTimeZone, wallTime, zonedTime, type WallTime } from './timeZone'
import { weekStartDay } from './weekStart'

const DAY_MS = 86_400_000

export function toDate(value: ISODateString | Date): Date {
  return value instanceof Date ? value : new Date(value)
}

/** The wall-clock reading of `value` in the student's zone (`monthIndex` 0–11, `weekday` 0 = Sunday). */
export function dayParts(value: ISODateString | Date): WallTime {
  return wallTime(toDate(value), getTimeZone())
}

/**
 * The moment the student's clock shows `year`-`monthIndex`-`day`, `minutes` after midnight. Values
 * roll over (day 0 = the last day of the month before, 1440 minutes = the next midnight).
 */
export function dateAt(year: number, monthIndex: number, day: number, minutes = 0): Date {
  return zonedTime(year, monthIndex, day, 0, minutes, 0, 0, getTimeZone())
}

export function startOfDay(value: ISODateString | Date): Date {
  const { year, monthIndex, day } = dayParts(value)
  return dateAt(year, monthIndex, day)
}

/**
 * 00:00 on the first day (the student's week start: Saturday, Sunday or Monday, D-069) of the week
 * containing `value`, in the student's zone.
 */
export function startOfWeek(value: ISODateString | Date): Date {
  const { year, monthIndex, day, weekday } = dayParts(value)
  return dateAt(year, monthIndex, day - ((weekday - weekStartDay() + 7) % 7))
}

/** A new date `days` calendar days after `value` (negative = before), same time of day on the clock. */
export function addDays(value: ISODateString | Date, days: number): Date {
  const date = toDate(value)
  const { year, monthIndex, day, hour, minute, second } = dayParts(date)
  return zonedTime(year, monthIndex, day + days, hour, minute, second, date.getUTCMilliseconds(), getTimeZone())
}

/** 0 = Sunday … 6 = Saturday, in the student's zone. */
export function weekdayIndex(value: ISODateString | Date): number {
  return dayParts(value).weekday
}

/** Same year and month in the student's zone. */
export function isSameMonth(a: ISODateString | Date, b: ISODateString | Date): boolean {
  const first = dayParts(a)
  const second = dayParts(b)
  return first.year === second.year && first.monthIndex === second.monthIndex
}

export function isSameDay(a: ISODateString | Date, b: ISODateString | Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime()
}

/**
 * Whole calendar days from `from` to `to` (ignores the time of day; a 23- or 25-hour day still counts as one).
 * Tomorrow = 1, today = 0, yesterday = -1.
 */
export function calendarDaysBetween(from: ISODateString | Date, to: ISODateString | Date): number {
  const a = dayParts(from)
  const b = dayParts(to)
  return Math.round((Date.UTC(b.year, b.monthIndex, b.day) - Date.UTC(a.year, a.monthIndex, a.day)) / DAY_MS)
}

/** Minutes since midnight on the student's clock: 18:30 → 1110. */
export function minutesOfDay(value: ISODateString | Date): number {
  const { hour, minute } = dayParts(value)
  return hour * 60 + minute
}

/** `day` (any time) at `minutes` after its midnight. 1440 = next midnight. */
export function atMinutes(day: Date, minutes: number): Date {
  const { year, monthIndex, day: date } = dayParts(day)
  return dateAt(year, monthIndex, date, minutes)
}

/** Duration in hours between two date-times. */
export function hoursBetween(start: ISODateString | Date, end: ISODateString | Date): number {
  return (toDate(end).getTime() - toDate(start).getTime()) / 3_600_000
}

/** 45 → "45 min", 60 → "1 h", 90 → "1 h 30 min" */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

const formatters = new Map<string, Intl.DateTimeFormat>()

/** `value` formatted with `Intl` in the browser's locale and the student's zone (formatters are cached). */
export function formatDateWith(value: ISODateString | Date, options: Intl.DateTimeFormatOptions): string {
  const timeZone = getTimeZone()
  const key = `${timeZone}|${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(undefined, { ...options, timeZone })
    formatters.set(key, formatter)
  }
  return formatter.format(toDate(value))
}

/** From `start` to `end` in the locale's range format: "14 – 20 Dec", "Dec 14 – 20", "14.–20. Dez." */
export function formatDateRange(start: Date, end: Date, options: Intl.DateTimeFormatOptions): string {
  const timeZone = getTimeZone()
  const key = `range|${timeZone}|${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(undefined, { ...options, timeZone })
    formatters.set(key, formatter)
  }
  return formatter.formatRange(start, end)
}

/** "10:00" (or "10:00 AM" where the locale uses 12 hours) */
export function formatTime(value: ISODateString | Date): string {
  return formatDateWith(value, { hour: '2-digit', minute: '2-digit' })
}

/** "10:00–11:30" (en-GB), "10:00 – 11:30 AM" (en-US): a time range in the locale's style. */
export function formatTimeRange(start: ISODateString | Date, end: ISODateString | Date): string {
  return formatDateRange(toDate(start), toDate(end), { hour: '2-digit', minute: '2-digit' })
}

/** "Sunday 22 November 2026" */
export function formatLongDate(value: ISODateString | Date): string {
  return formatDateWith(value, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

/** "Thu 26 Nov" */
export function formatShortDate(value: ISODateString | Date): string {
  return formatDateWith(value, { weekday: 'short', day: 'numeric', month: 'short' })
}

/** "26 Nov 2026" */
export function formatDate(value: ISODateString | Date): string {
  return formatDateWith(value, { day: 'numeric', month: 'short', year: 'numeric' })
}

/** "Wednesday 9 December" */
export function formatWeekdayDayMonth(value: ISODateString | Date): string {
  return formatDateWith(value, { weekday: 'long', day: 'numeric', month: 'long' })
}

/** "Mon" */
export function formatWeekday(value: ISODateString | Date): string {
  return formatDateWith(value, { weekday: 'short' })
}

/**
 * A time of day on the clock, from minutes after midnight, in the locale's style: 1110 → "18:30"
 * (or "6:30 PM"); 1440 → "24:00" where the locale counts 24 hours (the end of a day).
 */
export function formatClock(minutes: number): string {
  const key = 'clock'
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
    formatters.set(key, formatter)
  }
  const text = formatter.format(Date.UTC(2000, 0, 1, 0, minutes))
  return minutes === 1440 && text.startsWith('00') ? `24${text.slice(2)}` : text
}

/** "9" (the day of the month, for calendar cells) */
export function formatDayOfMonth(value: ISODateString | Date): string {
  return formatDateWith(value, { day: 'numeric' })
}

/** "Just now", "25 min ago", "3 h ago", "Yesterday", "3 days ago", then a short date. */
export function formatRelativeTime(value: ISODateString | Date, now: Date): string {
  const minutes = Math.round((now.getTime() - toDate(value).getTime()) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const days = calendarDaysBetween(value, now)
  if (days === 0) return `${Math.floor(minutes / 60)} h ago`
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return formatShortDate(value)
}

/** "Due today", "Due tomorrow", "In 5 days", "Overdue by 1 day" */
export function formatDueIn(daysRemaining: number): string {
  if (daysRemaining < 0) {
    const overdue = Math.abs(daysRemaining)
    return `Overdue by ${overdue} ${overdue === 1 ? 'day' : 'days'}`
  }
  if (daysRemaining === 0) return 'Due today'
  if (daysRemaining === 1) return 'Due tomorrow'
  return `In ${daysRemaining} days`
}

/** Greeting for the time of day: morning 05–11, afternoon 12–17, evening otherwise. */
export function getGreeting(now: Date): string {
  const { hour } = dayParts(now)
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 18) return 'Good afternoon'
  return 'Good evening'
}

/** A date as "YYYY-MM-DD" on the student's calendar (date inputs, date-only values). */
export function toDateInputValue(date: Date): string {
  const { year, monthIndex, day } = dayParts(date)
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * "2026-12-20" (a date input's value) → midnight of that day in the student's zone, or null if it
 * isn't a real date (2026-02-31 would roll over to March). `minutes` sets the time of day.
 */
export function parseDateInputValue(value: string, minutes = 0): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])]
  const date = dateAt(year, month, day, minutes)
  const parts = dayParts(date)
  return parts.year === year && parts.monthIndex === month && parts.day === day ? date : null
}

/** "10:30" (24 hours, for time inputs and stored class times), on the student's clock. */
export function toTimeInputValue(date: Date): string {
  const { hour, minute } = dayParts(date)
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}
