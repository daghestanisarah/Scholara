/**
 * Reading the Study Planner's deep links (D-051): `?week=YYYY-MM-DD` and `?session=<id>`.
 * Pure helpers, so the rules are unit-tested without the page.
 */
import { parseDateInputValue, startOfWeek } from '@/lib/dates'

/**
 * The week a `?week=` value asks for (its first day, D-069), `'invalid'` for a value that isn't a real
 * YYYY-MM-DD date, or null when there is no value.
 */
export function parseWeekParam(value: string | null): Date | 'invalid' | null {
  if (value === null) return null
  // 2026-02-31 would roll over to March: not a real date
  const date = parseDateInputValue(value)
  return date ? startOfWeek(date) : 'invalid'
}
