/**
 * Date helpers for EXPECTED values in tests (unit and e2e), written independently of the app's
 * `lib/dates.ts` so a bug there can't hide itself. Everything is local time (TZ = Asia/Amman).
 * Use them instead of literal dates whenever a value depends on NOW, so TEST_NOW works.
 */
import { NOW } from './now'

const LOCALE = 'en-GB'

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function startOfDay(date: Date): Date {
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  return day
}

/** Monday 00:00 of the week containing `date`. */
export function mondayOf(date: Date): Date {
  const day = startOfDay(date)
  return addDays(day, -((day.getDay() + 6) % 7))
}

/** "2026-12-09" */
export function dateOnly(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** A day of NOW's week: 0 = Monday … 6 = Sunday. */
export function weekday(index: number, from: Date = NOW): Date {
  return addDays(mondayOf(from), index)
}

/** "Thu 10 Dec" */
export function shortDay(date: Date): string {
  return date.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })
}

/** "Thursday 10 December" */
export function weekdayDayMonth(date: Date): string {
  return date.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })
}

/** "December" */
export function monthName(date: Date): string {
  return date.toLocaleDateString(LOCALE, { month: 'long' })
}

/** "December 2026" */
export function monthYear(date: Date): string {
  return date.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })
}

/** First and last day ("YYYY-MM-DD") of the month containing `date`. */
export function monthBounds(date: Date): { start: string; end: string } {
  return {
    start: dateOnly(new Date(date.getFullYear(), date.getMonth(), 1)),
    end: dateOnly(new Date(date.getFullYear(), date.getMonth() + 1, 0)),
  }
}

/** Calendar days from NOW's day to `date`'s day (negative in the past). */
export function daysFromNow(date: Date, now: Date = NOW): number {
  return Math.round((startOfDay(date).getTime() - startOfDay(now).getTime()) / 86_400_000)
}
