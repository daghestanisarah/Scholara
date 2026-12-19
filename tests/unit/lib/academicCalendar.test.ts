import { afterEach, describe, expect, it } from 'vitest'
import {
  calendarSourceText,
  countdownText,
  earliestDate,
  eventDateText,
  eventStartsSoon,
  examWindow,
  layoutBands,
  monthWeeks,
  nextExamPeriod,
  shortEventLabel,
  teachingWeekNumber,
  teachingWeekOne,
  toDateOnly,
} from '@/lib/academicCalendar'
import { checkCalendarFile, hasCalendarSignature } from '@/lib/calendarFiles'
import { eventFromForm, toFormValues, validateEventForm, vagueNote, weekOptions } from '@/features/calendar/calendarForm'
import { sampleCalendarEvents } from '@/data/mock/academicCalendar'
import { mockExams } from '@/data/mock/exams'
import { mockStudent } from '@/data/mock/student'
import type { AcademicEvent, ExtractedAcademicEvent } from '@/types'
import { NOW } from '../../now'
import { addDays, dateOnly, monthBounds, mondayOf, weekday } from '../../dates'

// Display rules take `now` explicitly: fixed dates here (Saturday 12 December 2026, 10:00)
const now = new Date(2026, 11, 12, 10)
const weekOne = new Date(2026, 8, 28)

describe('calendar files', () => {
  const bytes = (...values: number[]) => new Uint8Array(values)
  it('accepts an .ics that starts with BEGIN:VCALENDAR (BOM allowed)', () => {
    expect(hasCalendarSignature(new TextEncoder().encode('﻿BEGIN:VCALENDAR\r\nVER'), 'a.ics')).toBe(true)
    expect(hasCalendarSignature(new TextEncoder().encode('hello'), 'a.ics')).toBe(false)
  })
  it('checks PDF and PNG signatures', () => {
    expect(hasCalendarSignature(bytes(0x25, 0x50, 0x44, 0x46, 0x2d), 'a.pdf')).toBe(true)
    expect(hasCalendarSignature(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), 'a.png')).toBe(true)
  })
  it('checks old Word files (OLE: D0 CF 11 E0) and new ones (ZIP)', () => {
    expect(hasCalendarSignature(bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1), 'calendar.doc')).toBe(true)
    expect(hasCalendarSignature(bytes(0x50, 0x4b, 0x03, 0x04), 'calendar.doc')).toBe(false)
    expect(hasCalendarSignature(bytes(0x50, 0x4b, 0x03, 0x04), 'calendar.docx')).toBe(true)
  })
  it('rejects other types, empty files and files over 10 MB (the calendars bucket’s limit, D-071)', () => {
    expect(checkCalendarFile({ name: 'a.txt', size: 10 })).not.toBeNull()
    expect(checkCalendarFile({ name: 'a.pdf', size: 10 * 1024 * 1024 })).toBeNull()
    expect(checkCalendarFile({ name: 'a.pdf', size: 11 * 1024 * 1024 })).toBe('This file is 11.0 MB. Files can be up to 10 MB.')
    expect(checkCalendarFile({ name: 'a.pdf', size: 0 })).toBe('This file is empty. Choose another file.')
  })
})

describe('date texts and countdowns', () => {
  it('formats each precision', () => {
    expect(eventDateText({ start: '2027-01-01', end: '2027-01-31', precision: 'month' })).toBe('January (dates TBA)')
    expect(eventDateText({ start: '2026-12-14', end: '2026-12-20', precision: 'week' }, weekOne)).toBe('Week 12 · 14\u2009–\u200920 Dec (dates TBA)') // Intl's range format (en-GB: thin spaces)
    expect(eventDateText({ start: '2026-12-28', end: '2027-01-03', precision: 'range' })).toBe('28 Dec 2026\u2009–\u20093 Jan 2027') // Intl shows both years across New Year
    expect(eventDateText({ start: '2026-12-18', precision: 'day' })).toBe('Fri 18 Dec')
    expect(eventDateText({ start: '2026-12-18', precision: 'day' }, null, { year: true })).toBe('Fri 18 Dec 2026')
  })
  it('counts down: vague dates are approximate, near dates in days', () => {
    expect(countdownText({ start: '2027-01-01', end: '2027-01-31', precision: 'month' }, now)).toBe('starts in ~3 weeks')
    expect(countdownText({ start: '2026-12-14', end: '2026-12-31', precision: 'month' }, now)).toBe('starts in 2 days')
    expect(countdownText({ start: '2026-12-01', end: '2026-12-31', precision: 'month' }, now)).toBe('in progress')
    expect(countdownText({ start: '2026-12-01', end: '2026-12-12', precision: 'range' }, now)).toBe('ends today')
    expect(countdownText({ start: '2026-12-13', precision: 'day' }, now)).toBe('tomorrow')
    expect(countdownText({ start: '2026-12-12', precision: 'day' }, now)).toBe('today')
    expect(countdownText({ start: '2026-12-10', precision: 'day' }, now)).toBe('ended')
    expect(countdownText({ start: '2026-12-17', precision: 'day' }, now)).toBe('in 5 days')
    expect(countdownText({ start: '2027-01-15', precision: 'day' }, now)).toBe('in 5 weeks')
  })
  it('amber only for today and tomorrow (colour budget, D-032)', () => {
    expect(eventStartsSoon({ start: '2026-12-13' }, now)).toBe(true)
    expect(eventStartsSoon({ start: '2026-12-12' }, now)).toBe(true)
    expect(eventStartsSoon({ start: '2026-12-14' }, now)).toBe(false)
  })
  it('a period plans for its earliest date', () => {
    expect(toDateOnly(earliestDate({ start: '2027-01-01' }))).toBe('2027-01-01')
  })
  it('teaching weeks', () => {
    expect(teachingWeekNumber(now, weekOne)).toBe(11)
    expect(toDateOnly(teachingWeekOne([], { currentWeek: 11, now })!)).toBe('2026-09-28')
    expect(toDateOnly(teachingWeekOne([{ category: 'classes_start', start: '2026-09-30' }])!)).toBe('2026-09-28')
    expect(teachingWeekOne([])).toBeNull()
  })
  it('short labels for the Overview timeline', () => {
    expect(shortEventLabel({ category: 'holiday', title: 'Public holiday' })).toBe('Holiday')
    expect(shortEventLabel({ category: 'midterm_period', title: 'Midterm exams' })).toBe('Midterms')
    expect(shortEventLabel({ category: 'other', title: 'Graduation' })).toBe('Graduation')
  })
})

describe('month grid bands', () => {
  it('places periods in lanes and marks continuations', () => {
    const days = Array.from({ length: 7 }, (_, index) => new Date(2026, 11, 28 + index))
    const bands = layoutBands(
      [
        { title: 'Break', start: '2026-12-28', end: '2027-01-03' },
        { title: 'Final exams', start: '2027-01-01', end: '2027-01-31' },
        { title: 'Holiday', start: '2026-12-31' },
      ],
      days,
    )
    expect(bands.map((band) => [band.event.title, band.startColumn, band.endColumn, band.lane, band.continuesBefore, band.continuesAfter])).toEqual([
      ['Break', 0, 6, 0, false, false],
      ['Holiday', 3, 3, 1, false, false],
      ['Final exams', 4, 6, 1, false, true],
    ])
  })
  it('December 2026 has 5 week rows', () => expect(monthWeeks(2026, 11)).toHaveLength(5))
})

describe('event form', () => {
  const values = toFormValues({ title: 'Final exams', category: 'final_period', start: '2027-01-01', end: '2027-01-31', precision: 'month' }, weekOne)
  it('round-trips a month', () => {
    expect(values.month).toBe('2027-01')
    expect(eventFromForm(values, weekOne)).toEqual({ title: 'Final exams', category: 'final_period', start: '2027-01-01', end: '2027-01-31', precision: 'month' })
  })
  it('week number → Monday–Sunday', () => {
    expect(eventFromForm({ ...values, precision: 'week', week: '8' }, weekOne)).toEqual({ title: 'Final exams', category: 'final_period', start: '2026-11-16', end: '2026-11-22', precision: 'week' })
  })
  it('a one-day range becomes a day', () => {
    expect(eventFromForm({ ...values, precision: 'range', start: '2027-01-05', end: '2027-01-05' }, weekOne).precision).toBe('day')
  })
  it('validates the name and the order of the dates', () => {
    expect(validateEventForm({ ...values, title: ' ', precision: 'range', start: '2027-01-09', end: '2027-01-05' })).toEqual({
      title: 'Enter a name for this date.',
      end: 'The last day can’t be before the first day.',
    })
  })
  it('explains vague dates calmly', () => {
    expect(vagueNote(values, weekOne)).toBe('Only the month is given. Scholara will plan for the start of January.')
    expect(weekOptions(weekOne, '8')[7].label).toBe('Week 8 · 16\u2009–\u200922 Nov')
  })
})

// ── The sample calendar (demo extraction): built relative to NOW and the mock exams ──────────────

const finals = () => mockExams.filter((exam) => exam.type === 'final').map((exam) => new Date(exam.date)).sort((a, b) => a.getTime() - b.getTime())
const midterms = () => mockExams.filter((exam) => exam.type === 'midterm').map((exam) => new Date(exam.date)).sort((a, b) => a.getTime() - b.getTime())

describe('sample calendar', () => {
  const sample = sampleCalendarEvents(NOW)
  const byCategory = Object.fromEntries(sample.map((event) => [event.category, event])) as Record<string, ExtractedAcademicEvent>
  const sampleWeekOne = addDays(mondayOf(NOW), -(mockStudent.currentWeek - 1) * 7)

  it('has 11 dates', () => expect(sample).toHaveLength(11))
  it('classes start in teaching week 1; the semester a week earlier', () => {
    expect(byCategory.classes_start.start).toBe(dateOnly(sampleWeekOne))
    expect(byCategory.semester_start.start).toBe(dateOnly(addDays(sampleWeekOne, -7)))
  })
  it('a public holiday on Thursday of the current week', () => expect(byCategory.holiday.start).toBe(dateOnly(weekday(3))))
  it('registration is teaching week 12 (week precision)', () => {
    expect([byCategory.registration.start, byCategory.registration.precision]).toEqual([dateOnly(addDays(sampleWeekOne, 11 * 7)), 'week'])
  })
  it('the midterm period is the month of the first midterm (vague)', () => {
    const { start, end } = monthBounds(midterms()[0])
    expect(byCategory.midterm_period).toMatchObject({ title: 'Midterm exams', start, end, precision: 'month', confidence: 'medium', warning: 'Only the month is given' })
  })
  it('the final exams period is vague: the month of the finals, or their week if they span two months', () => {
    const [first] = finals()
    const last = finals().at(-1)!
    if (first.getMonth() === last.getMonth()) {
      expect(byCategory.final_period).toMatchObject({ title: 'Final exams', ...monthBounds(first), precision: 'month', confidence: 'medium' })
    } else {
      expect(byCategory.final_period).toMatchObject({ title: 'Final exams', start: dateOnly(mondayOf(first)), precision: 'week' })
    }
  })
  it('break the week before finals, classes end the Friday before, semester ends after the finals', () => {
    const finalsWeek = mondayOf(finals()[0])
    expect([byCategory.break.start, byCategory.break.end]).toEqual([dateOnly(addDays(finalsWeek, -7)), dateOnly(addDays(finalsWeek, -1))])
    expect(byCategory.classes_end.start).toBe(dateOnly(addDays(finalsWeek, -10)))
    expect(byCategory.semester_end.start).toBe(dateOnly(addDays(mondayOf(finals().at(-1)!), 11)))
  })
})

describe('examWindow: an exact exam overrides the vague period', () => {
  const events: AcademicEvent[] = sampleCalendarEvents(NOW).map((event, index) => ({ ...event, id: `cal-${index}`, source: 'calendar_upload' }))
  const window = (courseId: string, type: 'midterm' | 'final') => {
    const result = examWindow(courseId, type, events, mockExams)
    return result && (result.kind === 'exact' ? 'exact' : `period ${result.event.category}`)
  }
  it('courses with an exact final use it', () => expect(window('course-math250', 'final')).toBe('exact'))
  it('CS301 and CS315 have no exact final → the final period', () => {
    expect(window('course-cs301', 'final')).toBe('period final_period')
    expect(window('course-cs315', 'final')).toBe('period final_period')
  })
  it('CS315 has an exact midterm; CS340 falls under the midterm period', () => {
    expect(window('course-cs315', 'midterm')).toBe('exact')
    expect(window('course-cs340', 'midterm')).toBe('period midterm_period')
  })
})

describe('finals spanning two months → week precision', () => {
  const original = mockExams.map((exam) => exam.date)
  afterEach(() => mockExams.forEach((exam, index) => (exam.date = original[index])))

  it('uses the week of the first final', () => {
    // Move one final to the last day of the month before the others
    const [first] = finals()
    const earlier = new Date(first.getFullYear(), first.getMonth(), 0, 9)
    mockExams.find((exam) => exam.courseId === 'course-math250' && exam.type === 'final')!.date = earlier.toISOString()
    const period = sampleCalendarEvents(NOW).find((event) => event.category === 'final_period')!
    expect([period.precision, period.start, period.warning]).toEqual(['week', dateOnly(mondayOf(earlier)), 'Only the teaching week is given'])
  })
})

describe('nextExamPeriod (the Overview’s Next exam fallback)', () => {
  const events: AcademicEvent[] = sampleCalendarEvents(NOW).map((event, index) => ({ ...event, id: `cal-${index}`, source: 'calendar_upload' }))
  it('the first exam period or exam day that hasn’t ended', () => {
    const upcoming = events
      .filter((event) => ['midterm_period', 'final_period', 'exam_day'].includes(event.category) && (event.end ?? event.start) >= dateOnly(NOW))
      .sort((a, b) => a.start.localeCompare(b.start))[0]
    expect(nextExamPeriod(events, NOW)?.id).toBe(upcoming.id)
  })
  it('none once every exam period has ended', () => {
    expect(nextExamPeriod(events, addDays(NOW, 200))).toBeNull()
  })
  it('ignores dates that aren’t exams', () => {
    expect(nextExamPeriod(events.filter((event) => !event.category.includes('period')), NOW)).toBeNull()
  })
})

describe('calendarSourceText (Settings, D-070)', () => {
  const editedToday = '2026-12-09T05:00:00.000Z' // 08:00 in Amman, an hour before NOW

  it('an import alone says when it was uploaded, relative to now', () => {
    expect(calendarSourceText({ uploadedAt: '2026-12-09T04:00:00.000Z', fileName: 'calendar.pdf' }, NOW)).toBe('calendar.pdf, uploaded 2 h ago')
    expect(calendarSourceText({ uploadedAt: '2026-12-09T04:00:00.000Z' }, NOW)).toBe('Uploaded 2 h ago')
  })

  it('once a date was edited by hand: both days', () => {
    expect(calendarSourceText({ uploadedAt: '2026-12-02T08:00:00.000Z', fileName: 'calendar.pdf', editedAt: editedToday }, NOW)).toBe(
      'calendar.pdf, uploaded 2 Dec · edited 9 Dec',
    )
    expect(calendarSourceText({ uploadedAt: '2026-12-02T08:00:00.000Z', editedAt: editedToday }, NOW)).toBe('Uploaded 2 Dec · edited 9 Dec')
  })

  it('typed in by hand: “Entered by you” and the day; the year only when it isn’t this one', () => {
    expect(calendarSourceText({ editedAt: editedToday }, NOW)).toBe('Entered by you, 9 Dec')
    expect(calendarSourceText({ editedAt: '2025-11-30T10:00:00.000Z' }, NOW)).toBe('Entered by you, 30 Nov 2025')
    expect(calendarSourceText({}, NOW)).toBe('Added by you') // saved before edits were recorded
  })
})
