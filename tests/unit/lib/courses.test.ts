/** Course helpers for Add/Edit/Delete course (D-059). */
import { describe, expect, it } from 'vitest'
import {
  changesMoodleDetails,
  cleanCourseInput,
  courseDeletionLines,
  courseInputProblem,
  isMoodleCourse,
  isWeeklyGoal,
  nextCourseColor,
  suggestedWeeklyGoal,
  withWeeklyGoal,
  type CourseDeletionImpact,
  type CourseInput,
} from '@/lib/courses'
import { course } from '../factories'

const input = (changes: Partial<CourseInput> = {}): CourseInput => {
  const { id: _id, moodleCourseId: _moodle, ...rest } = course()
  return { ...rest, ...changes }
}

const NO_IMPACT: CourseDeletionImpact = {
  assignments: 0, projects: 0, exams: 0, materials: 0, studyTasks: 0, studySessions: 0, calendarDates: 0, notifications: 0, conversations: 0,
}

describe('nextCourseColor', () => {
  it('takes the first unused colour, then the least used', () => {
    expect(nextCourseColor([])).toBe('indigo')
    expect(nextCourseColor([{ color: 'indigo' }])).toBe('emerald')
    const all = (['indigo', 'emerald', 'amber', 'sky', 'rose'] as const).map((color) => ({ color }))
    expect(nextCourseColor([...all, { color: 'indigo' }])).toBe('emerald')
  })
})

describe('the weekly study target (D-064)', () => {
  it.each([
    [0, 3], // no credits
    [1, 1.5],
    [2, 3],
    [3, 4.5],
    [4, 6],
    [12, 18],
  ])('suggests 1.5 h per credit: %d credits → %d h', (credits, hours) => {
    expect(suggestedWeeklyGoal(credits)).toBe(hours)
    expect(isWeeklyGoal(hours)).toBe(true)
  })

  it('is 0.5 to 20 hours, in half hours', () => {
    expect([0.5, 4.5, 20].every(isWeeklyGoal)).toBe(true)
    expect([0, 0.25, 4.2, 20.5, -1, Number.NaN].some(isWeeklyGoal)).toBe(false)
  })

  it('a new course starts an empty progress record; an existing one keeps the rest', () => {
    const fresh = withWeeklyGoal(undefined, 'c1', 4.5)
    expect(fresh).toEqual({
      courseId: 'c1', weeklyGoalHours: 4.5, totalHoursStudied: 0, topicsCompleted: 0, totalTopics: 0, currentGrade: 0, weeklyHistory: [],
    })
    expect(withWeeklyGoal({ ...fresh, totalHoursStudied: 12 }, 'c1', 6)).toEqual({ ...fresh, totalHoursStudied: 12, weeklyGoalHours: 6 })
  })
})

describe('courseInputProblem', () => {
  it('accepts a valid course', () => expect(courseInputProblem(input())).toBeNull())
  it.each<[string, Partial<CourseInput>]>([
    ['an empty code', { code: ' ' }],
    ['a long title', { title: 'T'.repeat(201) }],
    ['fractional credits', { credits: 1.5 }],
    ['too many credits', { credits: 13 }],
    ['a target under half an hour', { weeklyGoalHours: 0 }],
    ['a target over 20 hours', { weeklyGoalHours: 20.5 }],
    ['a target in quarter hours', { weeklyGoalHours: 4.25 }],
    ['an unknown colour', { color: 'black' as CourseInput['color'] }],
    ['a class that ends first', { meetings: [{ day: 'monday', startTime: '11:00', endTime: '10:00', type: 'lecture', location: '' }] }],
  ])('refuses %s', (_name, changes) => expect(courseInputProblem(input(changes))).toBeInstanceOf(Error))
})

describe('Moodle courses (D-030)', () => {
  const moodle = course({ moodleCourseId: 'mdl-1' })
  it('are recognised by their Moodle id', () => {
    expect(isMoodleCourse(moodle)).toBe(true)
    expect(isMoodleCourse(course())).toBe(false)
  })
  it('may change colour, class times and weekly target only', () => {
    const meetings = [{ day: 'friday' as const, startTime: '09:00', endTime: '10:00', type: 'tutorial' as const, location: '' }]
    expect(changesMoodleDetails(moodle, input({ color: 'rose', meetings, weeklyGoalHours: 8 }))).toBe(false)
    expect(changesMoodleDetails(moodle, input({ code: ' CS301 ' }))).toBe(false) // trimmed first
    expect(changesMoodleDetails(moodle, input({ title: 'Renamed' }))).toBe(true)
    expect(changesMoodleDetails(moodle, input({ credits: 4 }))).toBe(true)
  })
})

describe('cleanCourseInput', () => {
  it('trims text fields and class rooms', () => {
    const cleaned = cleanCourseInput(
      input({ code: ' A1 ', meetings: [{ day: 'monday', startTime: '10:00', endTime: '11:00', type: 'lab', location: ' L2 ' }] }),
    )
    expect(cleaned.code).toBe('A1')
    expect(cleaned.meetings[0]?.location).toBe('L2')
  })
})

describe('courseDeletionLines', () => {
  it('lists only the kinds that have something, with plurals', () => {
    expect(courseDeletionLines(NO_IMPACT)).toEqual([])
    expect(courseDeletionLines({ ...NO_IMPACT, assignments: 3, exams: 1, materials: 2, calendarDates: 1, conversations: 4 })).toEqual([
      '3 assignments',
      '1 exam',
      '2 study materials',
      '1 calendar date',
    ])
  })
})
