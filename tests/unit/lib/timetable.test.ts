import { describe, expect, it } from 'vitest'
import {
  classConflicts, classText, classesBetween, classesOnDay, isTeachingDay, noClassesEvent, sessionsOverlappingClasses,
} from '@/lib/timetable'
import type { AcademicEvent, ClassMeeting } from '@/types'
import { at, course } from '../factories'

type CalendarEvent = Pick<AcademicEvent, 'category' | 'start' | 'end' | 'title'>

const lecture: ClassMeeting = { day: 'wednesday', startTime: '10:00', endTime: '11:30', location: 'Engineering Hall 210', type: 'lecture' }
const lab: ClassMeeting = { day: 'wednesday', startTime: '08:00', endTime: '09:00', location: '', type: 'lab' }
const courses = [course({ id: 'c1', code: 'CS301' }, [lecture, lab]), course({ id: 'c2', code: 'MATH250' }, [{ ...lecture, day: 'monday' }])]

const wednesday = new Date(2026, 11, 9)
const calendar: CalendarEvent[] = [
  { category: 'classes_start', start: '2026-09-28', title: 'Classes start' },
  { category: 'classes_end', start: '2027-01-07', title: 'Classes end' },
  { category: 'holiday', start: '2026-12-16', title: 'Public holiday' },
  { category: 'break', start: '2026-12-28', end: '2027-01-03', title: 'Winter break' },
]

describe('teaching days', () => {
  it('runs every week without a calendar', () => {
    expect(isTeachingDay([], wednesday)).toBe(true)
    expect(isTeachingDay([], new Date(2030, 0, 2))).toBe(true)
  })
  it('stops before classes start, after classes end, on holidays and during breaks', () => {
    expect(isTeachingDay(calendar, wednesday)).toBe(true)
    expect(isTeachingDay(calendar, new Date(2026, 8, 23))).toBe(false)
    expect(isTeachingDay(calendar, new Date(2027, 0, 13))).toBe(false)
    expect(isTeachingDay(calendar, new Date(2026, 11, 16))).toBe(false)
    expect(isTeachingDay(calendar, new Date(2026, 11, 30))).toBe(false)
    expect(isTeachingDay(calendar, new Date(2027, 0, 3))).toBe(false)
    expect(isTeachingDay(calendar, new Date(2027, 0, 4))).toBe(true)
  })
  it('names the holiday or break that cancels classes', () => {
    expect(noClassesEvent(calendar, new Date(2026, 11, 30))?.title).toBe('Winter break')
    expect(noClassesEvent(calendar, wednesday)).toBeUndefined()
  })
})

describe('classes on a day', () => {
  it('lists the day’s classes in time order', () => {
    const spans = classesOnDay(courses, calendar, wednesday)
    expect(spans.map((span) => [span.courseId, span.meeting.type])).toEqual([['c1', 'lab'], ['c1', 'lecture']])
    expect(spans[1].start).toEqual(new Date(2026, 11, 9, 10, 0))
    expect(spans[1].end).toEqual(new Date(2026, 11, 9, 11, 30))
    expect(spans[1].key).toBe('c1:2026-12-09:10:00')
  })
  it('has none on a holiday', () => {
    expect(classesOnDay(courses, calendar, new Date(2026, 11, 16))).toEqual([])
  })
  it('covers a range of days, both ends included', () => {
    const spans = classesBetween(courses, calendar, new Date(2026, 11, 7), new Date(2026, 11, 13))
    expect(spans.map((span) => span.key)).toEqual(['c2:2026-12-07:10:00', 'c1:2026-12-09:08:00', 'c1:2026-12-09:10:00'])
    // The week of the holiday still has Monday's class, but not Wednesday's
    expect(classesBetween(courses, calendar, new Date(2026, 11, 14), new Date(2026, 11, 20)).map((span) => span.courseId)).toEqual(['c2'])
  })
  it('reads as one line for lists and screen readers', () => {
    const [labSpan, lectureSpan] = classesOnDay(courses, [], wednesday)
    expect(classText(lectureSpan, 'CS301')).toBe('CS301 Lecture, 10:00–11:30, Engineering Hall 210')
    expect(classText(labSpan, 'CS301')).toBe('CS301 Lab, 08:00–09:00')
  })
})

describe('overlaps with study sessions', () => {
  it('finds the classes a session overlaps (touching ends don’t count)', () => {
    expect(classConflicts({ start: at(2026, 12, 9, 11), end: at(2026, 12, 9, 12) }, courses, calendar).map((c) => c.meeting.type)).toEqual(['lecture'])
    expect(classConflicts({ start: at(2026, 12, 9, 11, 30), end: at(2026, 12, 9, 12) }, courses, calendar)).toEqual([])
    expect(classConflicts({ start: at(2026, 12, 16, 10), end: at(2026, 12, 16, 11) }, courses, calendar)).toEqual([])
  })
  it('marks the sessions that overlap a class', () => {
    const classes = classesOnDay(courses, [], wednesday)
    const ids = sessionsOverlappingClasses(
      [
        { id: 'early', start: at(2026, 12, 9, 7), end: at(2026, 12, 9, 8) },
        { id: 'lab', start: at(2026, 12, 9, 8, 30), end: at(2026, 12, 9, 9, 30) },
        { id: 'gap', start: at(2026, 12, 9, 9), end: at(2026, 12, 9, 10) },
      ],
      classes,
    )
    expect([...ids]).toEqual(['lab'])
  })
})
