/**
 * Study times of day and weekdays, defined once (Settings and "Plan for me"). The times run 08:00–22:00
 * so every suggestion fits the planner's default 07:00–22:00 view (D-047).
 */
import type { StudyTimeOfDay, Weekday } from '@/types'

export interface StudyTimeRange {
  label: string
  /** 24-hour "HH:mm"; `end` "24:00" = midnight. */
  start: string
  end: string
}

export const STUDY_TIME_RANGES: Record<StudyTimeOfDay, StudyTimeRange> = {
  morning: { label: 'Morning', start: '08:00', end: '12:00' },
  afternoon: { label: 'Afternoon', start: '12:00', end: '17:00' },
  evening: { label: 'Evening', start: '17:00', end: '21:00' },
  night: { label: 'Night', start: '21:00', end: '22:00' },
}

export const STUDY_TIMES: StudyTimeOfDay[] = ['morning', 'afternoon', 'evening', 'night']

/** "Also use afternoons" (plan fixes, D-045). */
export const STUDY_TIME_PLURAL: Record<StudyTimeOfDay, string> = {
  morning: 'mornings',
  afternoon: 'afternoons',
  evening: 'evenings',
  night: 'nights',
}

/** "08:00–12:00" */
export function studyTimeHours(time: StudyTimeOfDay): string {
  const range = STUDY_TIME_RANGES[time]
  return `${range.start}–${range.end === '24:00' ? '00:00' : range.end}`
}

/** The stored order, Monday first. Shown in the student's own order with `orderedWeekdays` (D-069). */
export const WEEKDAYS: Weekday[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

export const WEEKDAY_LABEL: Record<Weekday, { short: string; long: string }> = {
  monday: { short: 'Mon', long: 'Monday' },
  tuesday: { short: 'Tue', long: 'Tuesday' },
  wednesday: { short: 'Wed', long: 'Wednesday' },
  thursday: { short: 'Thu', long: 'Thursday' },
  friday: { short: 'Fri', long: 'Friday' },
  saturday: { short: 'Sat', long: 'Saturday' },
  sunday: { short: 'Sun', long: 'Sunday' },
}
