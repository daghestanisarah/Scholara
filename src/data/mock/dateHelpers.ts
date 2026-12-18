/**
 * Date helpers used ONLY to generate mock data.
 *
 * All mock dates are relative to "now" (when the app loads), so deadlines,
 * exams and the weekly schedule always look current during development and
 * demos, whatever the real date is.
 */
import { wallTime, zonedTime } from '@/lib/timeZone'
import type { ISODateString, TimeString } from '@/types'

/**
 * The demo student's time zone (D-068): every mock date is a time on the clock in Amman, whatever
 * the device's zone, like the seed. `mockStudent.timeZone` is this zone.
 */
export const MOCK_TIME_ZONE = 'Asia/Amman'

/** `days` from today in Amman (negative = past) at Amman `time`. Default 23:59 (typical deadline). */
export function daysFromNow(days: number, time: TimeString = '23:59'): ISODateString {
  const [hours, minutes] = time.split(':').map(Number)
  const today = wallTime(new Date(), MOCK_TIME_ZONE)
  return zonedTime(today.year, today.monthIndex, today.day + days, hours, minutes, 0, 0, MOCK_TIME_ZONE).toISOString()
}

/**
 * A day relative to Monday of the CURRENT week (in Amman) at Amman `time`.
 * dayIndex: 0 = Monday … 6 = Sunday, 7 = next Monday, -7 = last Monday.
 */
export function weekDayAt(dayIndex: number, time: TimeString): ISODateString {
  const daysSinceMonday = (wallTime(new Date(), MOCK_TIME_ZONE).weekday + 6) % 7
  return daysFromNow(dayIndex - daysSinceMonday, time)
}

/** `hours` before now (for notification timestamps). */
export function hoursAgo(hours: number): ISODateString {
  return new Date(Date.now() - hours * 3_600_000).toISOString()
}
