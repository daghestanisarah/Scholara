/**
 * The class timetable (`Course.meetings`) as dated blocks, for the Study Planner (D-039). Pure functions.
 * - No classes on holidays and breaks from the semester calendar, nor before "Classes start" or
 *   after "Classes end" when the calendar has them. Without a calendar, classes run every week.
 * - Overlaps with study sessions are warnings, never blocked (like session overlaps, D-022).
 */
import { addDays, formatTime, startOfDay } from '@/lib/dates'
import type { AcademicEvent, ClassMeeting, ClassMeetingType, Course, ID, ISODateString } from '@/types'
import { eventEnd, isNonTeachingCategory, toDateOnly } from './academicCalendar'
import { WEEKDAYS } from './studyTimes'

export const CLASS_TYPE_LABEL: Record<ClassMeetingType, string> = {
  lecture: 'Lecture',
  lab: 'Lab',
  tutorial: 'Tutorial',
}

/** One class on one day. */
export interface ClassSpan {
  /** Unique per course, day and start time. */
  key: string
  courseId: ID
  meeting: ClassMeeting
  start: Date
  end: Date
}

type CalendarEvents = Pick<AcademicEvent, 'category' | 'start' | 'end' | 'title'>[]

/** The holiday or break that covers `day` (no classes), if any. */
export function noClassesEvent<T extends CalendarEvents[number]>(events: T[], day: Date): T | undefined {
  const key = toDateOnly(day)
  return events.find((event) => isNonTeachingCategory(event.category) && event.start <= key && eventEnd(event) >= key)
}

/** Whether classes run on `day` according to the calendar (within classes start–end, not a holiday or break). */
export function isTeachingDay(events: CalendarEvents, day: Date): boolean {
  const key = toDateOnly(day)
  const first = events.find((event) => event.category === 'classes_start')?.start
  const last = events.find((event) => event.category === 'classes_end')
  if (first && key < first) return false
  if (last && key > eventEnd(last)) return false
  return !noClassesEvent(events, day)
}

function at(day: Date, time: string): Date {
  const [hours, minutes] = time.split(':').map(Number)
  const date = startOfDay(day)
  date.setHours(hours, minutes, 0, 0)
  return date
}

/** The classes on `day`, in time order. */
export function classesOnDay(courses: Course[], events: CalendarEvents, day: Date): ClassSpan[] {
  if (!isTeachingDay(events, day)) return []
  const weekday = WEEKDAYS[(day.getDay() + 6) % 7]
  const spans: ClassSpan[] = []
  for (const course of courses) {
    for (const meeting of course.meetings) {
      if (meeting.day !== weekday) continue
      spans.push({
        key: `${course.id}:${toDateOnly(day)}:${meeting.startTime}`,
        courseId: course.id,
        meeting,
        start: at(day, meeting.startTime),
        end: at(day, meeting.endTime),
      })
    }
  }
  return spans.sort((a, b) => a.start.getTime() - b.start.getTime())
}

/** The classes from `from` to `to` (both days included). */
export function classesBetween(courses: Course[], events: CalendarEvents, from: Date, to: Date): ClassSpan[] {
  const spans: ClassSpan[] = []
  for (let day = startOfDay(from); day <= to; day = addDays(day, 1)) spans.push(...classesOnDay(courses, events, day))
  return spans
}

interface Span {
  start: ISODateString | Date
  end: ISODateString | Date
}

const time = (value: ISODateString | Date) => new Date(value).getTime()

/** The classes that overlap a time span (e.g. a session being added or moved). */
export function classConflicts(span: Span, courses: Course[], events: CalendarEvents): ClassSpan[] {
  const start = new Date(span.start)
  return classesOnDay(courses, events, start).filter((item) => time(span.start) < item.end.getTime() && item.start.getTime() < time(span.end))
}

/** IDs of the sessions that overlap at least one of `classes`. */
export function sessionsOverlappingClasses(sessions: (Span & { id: ID })[], classes: ClassSpan[]): Set<ID> {
  const ids = new Set<ID>()
  for (const session of sessions) {
    if (classes.some((item) => time(session.start) < item.end.getTime() && item.start.getTime() < time(session.end))) ids.add(session.id)
  }
  return ids
}

/** "CS301 Lecture, 10:00–11:30, Engineering Hall 210" (lists and screen readers). */
export function classText(span: ClassSpan, courseCode: string): string {
  return `${courseCode} ${CLASS_TYPE_LABEL[span.meeting.type]}, ${formatTime(span.start)}–${formatTime(span.end)}${span.meeting.location ? `, ${span.meeting.location}` : ''}`
}
