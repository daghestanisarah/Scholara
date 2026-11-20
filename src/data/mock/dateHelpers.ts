/**
 * Date helpers used ONLY to generate mock data.
 *
 * All mock dates are relative to "now" (when the app loads), so deadlines,
 * exams and the weekly schedule always look current during development and
 * demos, whatever the real date is.
 */
import type { ISODateString, TimeString } from '@/types'

function at(base: Date, time: TimeString): Date {
  const [hours, minutes] = time.split(':').map(Number)
  const date = new Date(base)
  date.setHours(hours, minutes, 0, 0)
  return date
}

/** `days` from today (negative = past) at local `time`. Default 23:59 (typical deadline). */
export function daysFromNow(days: number, time: TimeString = '23:59'): ISODateString {
  const base = new Date()
  base.setDate(base.getDate() + days)
  return at(base, time).toISOString()
}

/**
 * A day relative to Monday of the CURRENT week at local `time`.
 * dayIndex: 0 = Monday … 6 = Sunday, 7 = next Monday, -7 = last Monday.
 */
export function weekDayAt(dayIndex: number, time: TimeString): ISODateString {
  const today = new Date()
  const daysSinceMonday = (today.getDay() + 6) % 7
  return daysFromNow(dayIndex - daysSinceMonday, time)
}

/** `hours` before now (for notification timestamps). */
export function hoursAgo(hours: number): ISODateString {
  return new Date(Date.now() - hours * 3_600_000).toISOString()
}
