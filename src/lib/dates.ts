/**
 * Date helpers for display and derived values (days remaining, "today", etc.).
 * All calculations use the student's local time zone.
 */
import type { ISODateString } from '@/types'

/** Display locale: day-month order and 24h time, matching the mock data's "HH:mm" times. */
const LOCALE = 'en-GB'
const DAY_MS = 86_400_000

export function toDate(value: ISODateString | Date): Date {
  return value instanceof Date ? value : new Date(value)
}

export function startOfDay(value: ISODateString | Date): Date {
  const date = new Date(toDate(value))
  date.setHours(0, 0, 0, 0)
  return date
}

/** Monday 00:00 of the week containing `value`. */
export function startOfWeek(value: ISODateString | Date): Date {
  const date = startOfDay(value)
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return date
}

/** A new date `days` calendar days after `value` (negative = before), same time of day. */
export function addDays(value: ISODateString | Date, days: number): Date {
  const date = new Date(toDate(value))
  date.setDate(date.getDate() + days)
  return date
}

export function isSameDay(a: ISODateString | Date, b: ISODateString | Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime()
}

/**
 * Whole calendar days from `from` to `to` (ignores the time of day).
 * Tomorrow = 1, today = 0, yesterday = -1.
 */
export function calendarDaysBetween(from: ISODateString | Date, to: ISODateString | Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS)
}

/** Minutes since local midnight: 18:30 → 1110. */
export function minutesOfDay(value: ISODateString | Date): number {
  const date = toDate(value)
  return date.getHours() * 60 + date.getMinutes()
}

/** `day` (any time) at `minutes` after its midnight. 1440 = next midnight. */
export function atMinutes(day: Date, minutes: number): Date {
  const date = startOfDay(day)
  date.setMinutes(minutes)
  return date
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

/** "10:00" */
export function formatTime(value: ISODateString | Date): string {
  return toDate(value).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })
}

/** "Sunday 22 November 2026" */
export function formatLongDate(value: ISODateString | Date): string {
  return toDate(value).toLocaleDateString(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** "Thu 26 Nov" */
export function formatShortDate(value: ISODateString | Date): string {
  return toDate(value).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })
}

/** "26 Nov 2026" */
export function formatDate(value: ISODateString | Date): string {
  return toDate(value).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })
}

/** "Wednesday 9 December" */
export function formatWeekdayDayMonth(value: ISODateString | Date): string {
  return toDate(value).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })
}

/** "Mon" */
export function formatWeekday(value: ISODateString | Date): string {
  return toDate(value).toLocaleDateString(LOCALE, { weekday: 'short' })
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
  const hour = now.getHours()
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 18) return 'Good afternoon'
  return 'Good evening'
}

/** A date as "YYYY-MM-DD" in local time (date inputs). */
export function toDateInputValue(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
