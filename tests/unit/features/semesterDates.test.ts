/** "Enter your semester dates" (D-070): starting values, checks and the records it saves. */
import { afterEach, describe, expect, it } from 'vitest'
import {
  calendarFromSemesterDates,
  classesEndAfterWeeks,
  formWeekOne,
  keptDateCount,
  newBreak,
  semesterDatesValues,
  semesterDateEvents,
  splitCalendar,
  validateSemesterDates,
  withPrecision,
  type SemesterDatesValues,
} from '@/features/calendar/semesterDates'
import { parseDateOnly, toDateOnly } from '@/lib/academicCalendar'
import { resetWeekStart, setWeekStart } from '@/lib/weekStart'
import type { AcademicCalendar, AcademicEvent } from '@/types'

/** Teaching week 1 when the form has no start yet: Monday 7 December 2026. */
const FALLBACK = parseDateOnly('2026-12-07')

const empty = semesterDatesValues(null, '', FALLBACK)

/** Spring 2027: Monday 1 February to Sunday 20 June. */
const valid = (changes: Partial<SemesterDatesValues> = {}): SemesterDatesValues => ({
  ...empty,
  semester: 'Spring 2027',
  start: '2027-02-01',
  end: '2027-06-20',
  ...changes,
})

const event = (overrides: Partial<AcademicEvent> & Pick<AcademicEvent, 'id' | 'category' | 'start'>): AcademicEvent => ({
  title: overrides.category,
  precision: 'day',
  source: 'calendar_upload',
  ...overrides,
})

const imported: AcademicEvent[] = [
  event({ id: 'a', category: 'semester_start', title: 'First day of semester', start: '2027-02-01', originalText: '1 Feb: first day' }),
  event({ id: 'b', category: 'semester_end', title: 'Semester ends', start: '2027-06-20' }),
  event({ id: 'c', category: 'registration', title: 'Registration', start: '2027-01-20', end: '2027-01-25', precision: 'range' }),
  event({ id: 'd', category: 'midterm_period', title: 'Midterms', start: '2027-03-22', end: '2027-03-28', precision: 'week' }),
  event({ id: 'e', category: 'holiday', title: 'Labour Day', start: '2027-05-01' }),
  event({ id: 'f', category: 'exam_day', title: 'CS301 exam', start: '2027-04-10', courseId: 'course-cs301' }),
  event({ id: 'g', category: 'midterm_period', title: 'Second midterms', start: '2027-05-03', end: '2027-05-07', precision: 'range' }),
  event({ id: 'h', category: 'break', title: 'Lab break', start: '2027-04-12', courseId: 'course-cs301' }),
]

afterEach(() => resetWeekStart())

describe('splitCalendar', () => {
  it('owns the first non-course date of each main kind and every non-course break; keeps the rest', () => {
    const { single, breaks, kept } = splitCalendar(imported)
    expect(Object.fromEntries(Object.entries(single).map(([key, value]) => [key, value.id]))).toEqual({
      semester_start: 'a',
      semester_end: 'b',
      midterm_period: 'd',
    })
    expect(breaks.map((item) => item.id)).toEqual(['e'])
    expect(kept.map((item) => item.id)).toEqual(['c', 'f', 'g', 'h'])
    expect(keptDateCount(imported)).toBe(4)
  })
})

describe('semesterDatesValues', () => {
  it('starts empty, with the profile’s semester name, and nothing known about classes or exams', () => {
    expect(semesterDatesValues(null, 'Fall 2026', FALLBACK)).toMatchObject({
      semester: 'Fall 2026',
      start: '',
      end: '',
      classesStart: '',
      classesEndKind: 'none',
      midterm: { precision: 'none' },
      final: { precision: 'none' },
      breaks: [],
    })
  })

  it('opens filled in from the saved calendar', () => {
    const calendar: AcademicCalendar = { semester: 'Spring 2027', events: imported }
    const values = semesterDatesValues(calendar, 'Fall 2026', FALLBACK)
    expect(values).toMatchObject({
      semester: 'Spring 2027',
      start: '2027-02-01',
      end: '2027-06-20',
      classesEndKind: 'none',
      midterm: { precision: 'week', week: '8' },
      final: { precision: 'none' },
    })
    expect(values.breaks).toEqual([{ key: 'e', title: 'Labour Day', category: 'holiday', start: '2027-05-01', end: '' }])
  })
})

describe('teaching weeks', () => {
  it('count from the week classes start, else the semester start, else the fallback', () => {
    expect(toDateOnly(formWeekOne({ start: '2027-02-03', classesStart: '' }, FALLBACK))).toBe('2027-02-01')
    expect(toDateOnly(formWeekOne({ start: '2027-02-03', classesStart: '2027-02-10' }, FALLBACK))).toBe('2027-02-08')
    expect(toDateOnly(formWeekOne({ start: '', classesStart: '' }, FALLBACK))).toBe('2026-12-07')
  })

  it('follow the student’s week start (D-069)', () => {
    setWeekStart('sunday')
    expect(toDateOnly(formWeekOne({ start: '2027-02-03', classesStart: '' }, FALLBACK))).toBe('2027-01-31')
    expect(classesEndAfterWeeks(16, parseDateOnly('2027-01-31'))).toBe('2027-05-22')
  })

  it('16 teaching weeks from Monday 1 February end on Sunday 23 May', () => {
    expect(classesEndAfterWeeks(16, parseDateOnly('2027-02-01'))).toBe('2027-05-23')
  })
})

describe('withPrecision', () => {
  it('gives an empty week or month a first choice, and keeps what was there', () => {
    const today = parseDateOnly('2026-12-09')
    expect(withPrecision(empty.midterm, 'week', '', today)).toMatchObject({ precision: 'week', week: '1' })
    expect(withPrecision(empty.final, 'month', '2027-06-20', today)).toMatchObject({ precision: 'month', month: '2027-06' })
    expect(withPrecision(empty.final, 'month', '', today).month).toBe('2026-12')
    expect(withPrecision({ ...empty.midterm, week: '9' }, 'week', '', today).week).toBe('9')
  })
})

describe('validateSemesterDates', () => {
  it('accepts the three required fields alone', () => {
    expect(validateSemesterDates(valid(), FALLBACK)).toEqual({})
  })

  it('needs a name, a start and an end', () => {
    expect(validateSemesterDates(empty, FALLBACK)).toEqual({
      semester: 'Enter the semester’s name, e.g. “Fall 2026”.',
      start: 'Choose the first day of the semester.',
      end: 'Choose the last day of the semester.',
    })
    expect(validateSemesterDates(valid({ semester: 'x'.repeat(31) }), FALLBACK).semester).toBe('Keep the name under 30 characters.')
  })

  it('the semester ends after it starts', () => {
    expect(validateSemesterDates(valid({ end: '2027-02-01' }), FALLBACK).end).toBe('The semester has to end after it starts.')
    expect(validateSemesterDates(valid({ end: '2027-01-31' }), FALLBACK).end).toBe('The semester has to end after it starts.')
  })

  it('classes start and end within the semester, in order', () => {
    expect(validateSemesterDates(valid({ classesStart: '2027-01-31' }), FALLBACK).classesStart).toBe('Choose a day from 1 Feb to 20 Jun.')
    expect(validateSemesterDates(valid({ classesEndKind: 'date' }), FALLBACK).classesEnd).toBe('Choose the last day of classes.')
    expect(validateSemesterDates(valid({ classesEndKind: 'date', classesEnd: '2027-06-21' }), FALLBACK).classesEnd).toBe(
      'Choose a day from 1 Feb to 20 Jun.',
    )
    expect(
      validateSemesterDates(valid({ classesStart: '2027-02-10', classesEndKind: 'date', classesEnd: '2027-02-08' }), FALLBACK).classesEnd,
    ).toBe('Classes can’t end before they start.')
  })

  it('the number of teaching weeks is 1 to 30 and fits in the semester', () => {
    for (const teachingWeeks of ['', '0', '2.5', '31', 'abc']) {
      expect(validateSemesterDates(valid({ classesEndKind: 'weeks', teachingWeeks }), FALLBACK).teachingWeeks).toBe('Enter 1 to 30 weeks.')
    }
    expect(validateSemesterDates(valid({ classesEndKind: 'weeks', teachingWeeks: '20' }), FALLBACK)).toEqual({})
    expect(validateSemesterDates(valid({ classesEndKind: 'weeks', teachingWeeks: '21' }), FALLBACK).teachingWeeks).toBe(
      'That runs past the semester’s last day (20 Jun).',
    )
  })

  it('the final exams fall within the semester; a month only has to touch it', () => {
    const final = { ...empty.final, precision: 'range' as const, start: '2027-06-10', end: '2027-06-24' }
    expect(validateSemesterDates(valid({ final }), FALLBACK)).toEqual({ 'final-start': 'The final exams have to fall within the semester.' })
    expect(validateSemesterDates(valid({ final: { ...final, end: '2027-06-20' } }), FALLBACK)).toEqual({})
    expect(validateSemesterDates(valid({ final: { ...final, end: '2027-06-01' } }), FALLBACK)).toEqual({
      'final-end': 'The last day can’t be before the first day.',
    })
    expect(validateSemesterDates(valid({ final: { ...empty.final, precision: 'month', month: '2027-06' } }), FALLBACK)).toEqual({})
    expect(validateSemesterDates(valid({ final: { ...empty.final, precision: 'month', month: '2027-07' } }), FALLBACK)).toEqual({
      'final-month': 'The final exams have to fall within the semester.',
    })
  })

  it('the midterms too, by week, day or range', () => {
    expect(validateSemesterDates(valid({ midterm: { ...empty.midterm, precision: 'week', week: '8' } }), FALLBACK)).toEqual({})
    expect(validateSemesterDates(valid({ midterm: { ...empty.midterm, precision: 'week', week: '25' } }), FALLBACK)).toEqual({
      'midterm-week': 'The midterms have to fall within the semester.',
    })
    expect(validateSemesterDates(valid({ midterm: { ...empty.midterm, precision: 'day' } }), FALLBACK)).toEqual({ 'midterm-date': 'Choose a date.' })
  })

  it('every break has a name and a first day, and lies within the semester', () => {
    const row = { ...newBreak(), key: 'x' }
    expect(validateSemesterDates(valid({ breaks: [row] }), FALLBACK)).toEqual({
      'break-x-title': 'Enter a name, e.g. “Winter break”.',
      'break-x-start': 'Choose the first day.',
    })
    const spring = { ...row, title: 'Spring break', start: '2027-04-05', end: '2027-04-09' }
    expect(validateSemesterDates(valid({ breaks: [spring] }), FALLBACK)).toEqual({})
    expect(validateSemesterDates(valid({ breaks: [{ ...spring, end: '2027-04-01' }] }), FALLBACK)).toEqual({
      'break-x-end': 'The last day can’t be before the first day.',
    })
    const outside = 'Breaks and holidays fall within the semester (from 1 Feb to 20 Jun).'
    expect(validateSemesterDates(valid({ breaks: [{ ...spring, start: '2027-01-30' }] }), FALLBACK)).toEqual({ 'break-x-start': outside })
    expect(validateSemesterDates(valid({ breaks: [{ ...spring, start: '2027-06-18', end: '2027-06-25' }] }), FALLBACK)).toEqual({
      'break-x-end': outside,
    })
  })
})

describe('semesterDateEvents', () => {
  it('turns the values into calendar records', () => {
    const values = valid({
      classesStart: '2027-02-08',
      classesEndKind: 'weeks',
      teachingWeeks: '15',
      midterm: { ...empty.midterm, precision: 'week', week: '8' },
      final: { ...empty.final, precision: 'range', start: '2027-06-06', end: '2027-06-17' },
      breaks: [
        { key: '1', title: ' Spring break ', category: 'break', start: '2027-04-05', end: '2027-04-09' },
        { key: '2', title: 'Labour Day', category: 'holiday', start: '2027-05-01', end: '2027-05-01' },
      ],
    })
    expect(semesterDateEvents(values, FALLBACK)).toEqual([
      { title: 'Semester starts', category: 'semester_start', start: '2027-02-01', precision: 'day' },
      { title: 'Semester ends', category: 'semester_end', start: '2027-06-20', precision: 'day' },
      { title: 'Classes start', category: 'classes_start', start: '2027-02-08', precision: 'day' },
      { title: 'Classes end', category: 'classes_end', start: '2027-05-23', precision: 'day' },
      { title: 'Midterm exams', category: 'midterm_period', start: '2027-03-29', end: '2027-04-04', precision: 'week' },
      { title: 'Final exams', category: 'final_period', start: '2027-06-06', end: '2027-06-17', precision: 'range' },
      { title: 'Spring break', category: 'break', start: '2027-04-05', end: '2027-04-09', precision: 'range' },
      { title: 'Labour Day', category: 'holiday', start: '2027-05-01', precision: 'day' },
    ])
  })

  it('a month-only final period covers the whole month', () => {
    const [, , final] = semesterDateEvents(valid({ final: { ...empty.final, precision: 'month', month: '2027-06' } }), FALLBACK)
    expect(final).toEqual({ title: 'Final exams', category: 'final_period', start: '2027-06-01', end: '2027-06-30', precision: 'month' })
  })
})

describe('calendarFromSemesterDates', () => {
  const calendar: AcademicCalendar = { semester: 'Spring 2027', events: imported }

  it('saved unchanged, every date keeps its record (imported dates stay imported); the uncovered ones stay', () => {
    const values = semesterDatesValues(calendar, '', FALLBACK)
    const saved = calendarFromSemesterDates(values, imported, FALLBACK)
    const { id: _id, ...firstDay } = imported[0]
    expect(saved).toHaveLength(imported.length)
    expect(saved).toContainEqual(firstDay)
    expect(saved.every((item) => !('id' in item))).toBe(true)
    expect(saved.map((item) => item.title).sort()).toEqual(imported.map((item) => item.title).sort())
  })

  it('a changed date becomes the student’s, keeping its title; a removed break goes; a new one is added', () => {
    const values = semesterDatesValues(calendar, '', FALLBACK)
    const saved = calendarFromSemesterDates(
      { ...values, start: '2027-02-02', breaks: [{ key: 'n', title: 'Eid break', category: 'break', start: '2027-03-09', end: '2027-03-11' }] },
      imported,
      FALLBACK,
    )
    expect(saved.find((item) => item.category === 'semester_start')).toEqual({
      title: 'First day of semester',
      category: 'semester_start',
      start: '2027-02-02',
      precision: 'day',
      source: 'student',
    })
    expect(saved.some((item) => item.title === 'Labour Day')).toBe(false)
    expect(saved.find((item) => item.title === 'Eid break')).toMatchObject({ source: 'student', precision: 'range' })
    // Registration, the course's exam day and break, and the second midterms stay as they were
    for (const title of ['Registration', 'CS301 exam', 'Lab break', 'Second midterms']) {
      expect(saved.find((item) => item.title === title)).toMatchObject({ source: 'calendar_upload' })
    }
  })

  it('earliest first', () => {
    const saved = calendarFromSemesterDates(semesterDatesValues(calendar, '', FALLBACK), imported, FALLBACK)
    const starts = saved.map((item) => item.start)
    expect(starts).toEqual([...starts].sort())
  })
})
