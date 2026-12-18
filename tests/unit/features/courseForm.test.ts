/** Add course / Edit course form (D-059): validation and conversion. */
import { describe, expect, it } from 'vitest'
import {
  courseToValues,
  emptyCourseValues,
  emptyMeeting,
  hasCourseErrors,
  toCourseInput,
  validateCourse,
  weeklyGoalHint,
  withCredits,
  type CourseFormValues,
} from '@/features/courses/courseForm'
import { course } from '../factories'

const valid = (changes: Partial<CourseFormValues> = {}): CourseFormValues => ({
  ...emptyCourseValues([]),
  code: 'CS101',
  title: 'Intro to Programming',
  ...changes,
})

describe('emptyCourseValues', () => {
  it('starts with 3 credits, no class times and the first colour no course uses', () => {
    expect(emptyCourseValues([])).toMatchObject({ credits: '3', meetings: [], color: 'indigo' })
    expect(emptyCourseValues([{ color: 'indigo' }, { color: 'emerald' }]).color).toBe('amber')
  })
})

describe('the weekly study target (D-064)', () => {
  it('follows the credits until the student types their own', () => {
    const start = emptyCourseValues([])
    expect(start.weeklyGoalHours).toBe('4.5')
    expect(withCredits(start, '4')).toMatchObject({ credits: '4', weeklyGoalHours: '6' })
    expect(withCredits(start, '0').weeklyGoalHours).toBe('3')
    // While the credits are being typed, the target waits
    expect(withCredits(start, '')).toMatchObject({ credits: '', weeklyGoalHours: '4.5' })
    expect(withCredits({ ...start, weeklyGoalHours: '8', goalFollowsCredits: false }, '4').weeklyGoalHours).toBe('8')
  })

  it('a saved target is never replaced; a course without one gets the suggestion', () => {
    expect(withCredits(courseToValues(course(), 5), '1').weeklyGoalHours).toBe('5')
    expect(courseToValues(course({ credits: 4 })).weeklyGoalHours).toBe('6')
  })

  it('the hint says how the suggestion is chosen', () => {
    expect(weeklyGoalHint('3')).toBe('Suggested: 1.5 h per credit hour. Change it to suit you.')
    expect(weeklyGoalHint('')).toBe('Suggested: 1.5 h per credit hour. Change it to suit you.')
    expect(weeklyGoalHint('6', 'ects')).toBe('Suggested: 0.75 h per ECTS credit. Change it to suit you.')
    expect(weeklyGoalHint('3', 'none')).toBe('Suggested: 3 h per course. Change it to suit you.')
    expect(weeklyGoalHint('0')).toBe('Suggested: 3 h for a course without credits. Change it to suit you.')
  })

  it.each([[''], ['0'], ['20.5'], ['4.2'], ['many']])('refuses %j hours', (weeklyGoalHours) => {
    expect(validateCourse(valid({ weeklyGoalHours }), []).fields.weeklyGoalHours).toBe('Enter 0.5 to 20 hours, in half hours, e.g. 4.5.')
  })

  it.each([['0.5'], ['20'], ['7.5']])('accepts %j hours', (weeklyGoalHours) => {
    expect(validateCourse(valid({ weeklyGoalHours }), []).fields.weeklyGoalHours).toBeUndefined()
  })
})

describe('validateCourse', () => {
  it('accepts a course with only a code and a title', () => {
    expect(hasCourseErrors(validateCourse(valid(), []))).toBe(false)
  })

  it('needs a code and a title', () => {
    const { fields } = validateCourse(valid({ code: '  ', title: '' }), [])
    expect(fields.code).toBe('Enter the course code, e.g. CS301.')
    expect(fields.title).toBe('Enter the course title.')
  })

  it('refuses a code the student already has, ignoring case and spaces', () => {
    expect(validateCourse(valid({ code: 'cs 301' }), ['CS301']).fields.code).toBe('You already have cs 301.')
    expect(validateCourse(valid({ code: 'CS302' }), ['CS301']).fields.code).toBeUndefined()
  })

  it.each([[''], ['-1'], ['13'], ['2.25'], ['three']])('refuses %j credit hours', (credits) => {
    expect(validateCourse(valid({ credits }), []).fields.credits).toBe('Enter 0 to 12, in half steps, e.g. 3.')
  })

  it.each([['0'], ['2.5'], ['12']])('accepts %j credit hours', (credits) => {
    expect(validateCourse(valid({ credits }), []).fields.credits).toBeUndefined()
  })

  it('ECTS credits go up to 30; with no credit system the hidden value is kept as it is (D-069)', () => {
    expect(validateCourse(valid({ credits: '30' }), [], 'ects').fields.credits).toBeUndefined()
    expect(validateCourse(valid({ credits: '31' }), [], 'ects').fields.credits).toBe('Enter 0 to 30, in half steps, e.g. 6.')
    expect(validateCourse(valid({ credits: '13' }), [], 'none').fields.credits).toBeUndefined()
  })

  it('a new course starts with a typical value for the system, and its suggested target', () => {
    expect(emptyCourseValues([], 'ects')).toMatchObject({ credits: '6', weeklyGoalHours: '4.5' })
    expect(emptyCourseValues([], 'none')).toMatchObject({ credits: '0', weeklyGoalHours: '3' })
    expect(withCredits(emptyCourseValues([], 'ects'), '10', 'ects')).toMatchObject({ weeklyGoalHours: '7.5' })
  })

  it('limits the lengths', () => {
    const { fields } = validateCourse(
      valid({ code: 'C'.repeat(21), title: 'T'.repeat(201), instructor: 'I'.repeat(101), description: 'D'.repeat(2001) }),
      [],
    )
    expect(Object.keys(fields).sort()).toEqual(['code', 'description', 'instructor', 'title'])
  })

  it('reports a class that ends before it starts, by row', () => {
    const good = emptyMeeting()
    const bad = { ...emptyMeeting(), startTime: '12:00', endTime: '11:00' }
    const empty = { ...emptyMeeting(), endTime: '' }
    const { meetings } = validateCourse(valid({ meetings: [good, bad, empty] }), [])
    expect(meetings).toEqual({ [bad.key]: 'The class must end after it starts.', [empty.key]: 'Enter a start and end time.' })
  })
})

describe('toCourseInput / courseToValues', () => {
  it('trims the text and turns credits and the target into numbers', () => {
    const meeting = { ...emptyMeeting(), location: '  Room 2 ' }
    expect(toCourseInput(valid({ code: ' CS101 ', instructor: ' Dr. A ', credits: '4', weeklyGoalHours: '6.5', meetings: [meeting] }))).toEqual({
      code: 'CS101',
      title: 'Intro to Programming',
      instructor: 'Dr. A',
      credits: 4,
      weeklyGoalHours: 6.5,
      color: 'indigo',
      description: '',
      meetings: [{ day: 'monday', startTime: '10:00', endTime: '11:30', type: 'lecture', location: 'Room 2' }],
    })
  })

  it('round-trips a course', () => {
    const existing = course({ id: 'c9', color: 'rose' }, [
      { day: 'tuesday', startTime: '08:00', endTime: '09:30', type: 'lab', location: 'Lab 1' },
    ])
    const { id: _id, ...input } = existing
    expect(toCourseInput(courseToValues(existing, 5))).toEqual({ ...input, weeklyGoalHours: 5 })
  })
})
