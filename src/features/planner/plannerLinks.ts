/**
 * Reading the Study Planner's deep links (D-051): `?week=YYYY-MM-DD` and `?session=<id>`.
 * Pure helpers, so the rules are unit-tested without the page.
 */
import { startOfWeek } from '@/lib/dates'

/**
 * The week a `?week=` value asks for (its Monday), `'invalid'` for a value that isn't a real
 * YYYY-MM-DD date, or null when there is no value.
 */
export function parseWeekParam(value: string | null): Date | 'invalid' | null {
  if (value === null) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return 'invalid'
  const [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])]
  const date = new Date(year, month, day)
  // 2026-02-31 would roll over to March: not a real date
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return 'invalid'
  return startOfWeek(date)
}
