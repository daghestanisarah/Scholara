/** Course helpers for Add/Edit/Delete course (D-059). */
import { describe, expect, it } from 'vitest'
import {
  cleanCourseInput,
  courseDeletionLines,
  courseInputProblem,
  creditsText,
  isCredits,
  isWeeklyGoal,
  nextCourseColor,
  suggestedWeeklyGoal,
  withWeeklyGoal,
  type CourseDeletionImpact,
  type CourseInput,
} from '@/lib/courses'
import { course } from '../factories'

const input = (changes: Partial<CourseInput> = {}): CourseInput => {
  const { id: _id, ...rest } = course()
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

describe('credit systems (D-069)', () => {
  it.each([
    [6, 4.5], // the same as 3 credit hours
    [5, 4], // 3.75 → the nearest half hour
    [7.5, 5.5], // 5.625 → 5.5
    [30, 20], // capped
    [0, 3], // no credits
  ])('suggests 0.75 h per ECTS credit: %d ECTS → %d h', (credits, hours) => {
    expect(suggestedWeeklyGoal(credits, 'ects')).toBe(hours)
  })

  it('suggests 3 h per course when the university uses no credits, whatever the number', () => {
    expect([0, 3, 6].map((credits) => suggestedWeeklyGoal(credits, 'none'))).toEqual([3, 3, 3])
  })

  it('labels credits in the student\'s system, and hides them without one', () => {
    expect(creditsText(3, 'credit_hours')).toBe('3 credit hours')
    expect(creditsText(1, 'credit_hours')).toBe('1 credit hour')
    expect(creditsText(1.5, 'credit_hours')).toBe('1.5 credit hours')
    expect(creditsText(6, 'ects')).toBe('6 ECTS')
    expect(creditsText(7.5, 'ects')).toBe('7.5 ECTS')
    expect(creditsText(3, 'none')).toBeNull()
  })

  it('credits are half steps from 0 to the given maximum (30 by default)', () => {
    expect([0, 0.5, 12, 30].every((credits) => isCredits(credits))).toBe(true)
    expect([-0.5, 0.25, 30.5, Number.NaN].some((credits) => isCredits(credits))).toBe(false)
    expect(isCredits(12.5, 12)).toBe(false)
  })
})

describe('courseInputProblem', () => {
  it('accepts a valid course', () => expect(courseInputProblem(input())).toBeNull())
  // The widest range for every system (D-069): switching systems never makes a saved course invalid
  it.each([0, 7.5, 13, 30])('accepts %d credits', (credits) => expect(courseInputProblem(input({ credits }))).toBeNull())
  it.each<[string, Partial<CourseInput>]>([
    ['an empty code', { code: ' ' }],
    ['a long title', { title: 'T'.repeat(201) }],
    ['credits in quarter steps', { credits: 1.25 }],
    ['negative credits', { credits: -1 }],
    ['more than 30 credits', { credits: 30.5 }],
    ['a target under half an hour', { weeklyGoalHours: 0 }],
    ['a target over 20 hours', { weeklyGoalHours: 20.5 }],
    ['a target in quarter hours', { weeklyGoalHours: 4.25 }],
    ['an unknown colour', { color: 'black' as CourseInput['color'] }],
    ['a class that ends first', { meetings: [{ day: 'monday', startTime: '11:00', endTime: '10:00', type: 'lecture', location: '' }] }],
  ])('refuses %s', (_name, changes) => expect(courseInputProblem(input(changes))).toBeInstanceOf(Error))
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
