import type { ID, TimeString, Weekday } from './common'

/**
 * Accent color key used to tell courses apart in the UI (calendar blocks, badges).
 * The UI maps each key to Tailwind classes. The data never contains raw colors.
 */
export type CourseColor = 'indigo' | 'emerald' | 'amber' | 'sky' | 'rose'

export type ClassMeetingType = 'lecture' | 'lab' | 'tutorial'

/** A recurring weekly class (the university timetable, not self-study). */
export interface ClassMeeting {
  day: Weekday
  startTime: TimeString
  endTime: TimeString
  location: string
  type: ClassMeetingType
}

export interface Course {
  id: ID
  /** Official course code, e.g. "CS301". */
  code: string
  title: string
  description: string
  instructor: string
  credits: number
  color: CourseColor
  meetings: ClassMeeting[]
  /** Identifier in the university Moodle portal (filled by the future Moodle sync). */
  moodleCourseId?: string
}
