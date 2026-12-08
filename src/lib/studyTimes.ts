/** Study times of day and weekdays, defined once (Settings now, the schedule generator later). */
import type { StudyTimeOfDay, Weekday } from '@/types'

export interface StudyTimeRange {
  label: string
  /** 24-hour "HH:mm"; `end` "24:00" = midnight. */
  start: string
  end: string
}

export const STUDY_TIME_RANGES: Record<StudyTimeOfDay, StudyTimeRange> = {
  morning: { label: 'Morning', start: '06:00', end: '12:00' },
  afternoon: { label: 'Afternoon', start: '12:00', end: '17:00' },
  evening: { label: 'Evening', start: '17:00', end: '21:00' },
  night: { label: 'Night', start: '21:00', end: '24:00' },
}

export const STUDY_TIMES: StudyTimeOfDay[] = ['morning', 'afternoon', 'evening', 'night']

/** "06:00–12:00" */
export function studyTimeHours(time: StudyTimeOfDay): string {
  const range = STUDY_TIME_RANGES[time]
  return `${range.start}–${range.end === '24:00' ? '00:00' : range.end}`
}

/** Monday first, like the planner. */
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
