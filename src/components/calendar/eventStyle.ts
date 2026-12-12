import { isNonTeachingCategory, isVague } from '@/lib/academicCalendar'
import type { AcademicEvent } from '@/types'

export type EventLook = 'period' | 'vague' | 'non_teaching' | 'day'

/**
 * How an academic date looks on a calendar (D-037), without status colours:
 * - `period`: exact multi-day period (e.g. a date range of exams): soft navy;
 * - `vague`: dates still to be announced (week or month only): paler navy, dashed border;
 * - `non_teaching`: holidays and breaks: neutral with thin diagonal lines;
 * - `day`: a single date (deadline, classes start): neutral chip with the category icon.
 */
export function eventLook(event: Pick<AcademicEvent, 'category' | 'precision' | 'start' | 'end'>): EventLook {
  if (isNonTeachingCategory(event.category)) return 'non_teaching'
  if (isVague(event)) return 'vague'
  if (event.end && event.end > event.start) return 'period'
  return 'day'
}

export const EVENT_LOOK_CLASS: Record<EventLook, string> = {
  period: 'bg-primary-100 text-primary-700',
  vague: 'border border-dashed border-primary-200 bg-primary-50 text-primary-700',
  non_teaching: 'border border-line bg-canvas bg-hatch text-ink-muted',
  day: 'border border-line bg-surface text-ink',
}

/** Small dot on the phone grid. */
export const EVENT_DOT_CLASS: Record<EventLook, string> = {
  period: 'bg-primary-600',
  vague: 'bg-primary-200',
  non_teaching: 'bg-line-strong',
  day: 'bg-ink-muted',
}
