/** Rules for the student's items shared by both data sources: grades (D-066) and exam coverage (D-044). */
import { describe, expect, it } from 'vitest'
import { coverageProblem, formatGrade, gradeProblem } from '@/lib/studentItems'

describe('gradeProblem', () => {
  it.each([[null], [undefined], [{ grade: 17.5, maxGrade: 20 }], [{ grade: 0, maxGrade: 10 }], [{ grade: 10, maxGrade: 10 }], [{ grade: 0.25, maxGrade: 0.5 }]])(
    'accepts %j',
    (input) => expect(gradeProblem(input)).toBeNull(),
  )
  it.each([
    [{ grade: 5, maxGrade: 0 }, '“Out of” must be more than 0'],
    [{ grade: 5, maxGrade: Number.NaN }, '“Out of” must be more than 0'],
    [{ grade: 20.5, maxGrade: 20 }, 'A grade is from 0 to “Out of”'],
    [{ grade: -1, maxGrade: 20 }, 'A grade is from 0 to “Out of”'],
    [{ grade: Number.NaN, maxGrade: 20 }, 'A grade is from 0 to “Out of”'],
  ])('refuses %j', (input, message) => expect(gradeProblem(input)?.message).toBe(message))
})

describe('formatGrade', () => {
  it.each([
    [17.5, 20, '17.5 / 20 (88%)'], // 87.5 rounds up
    [88, 100, '88 / 100 (88%)'],
    [0, 10, '0 / 10 (0%)'],
    [1, 3, '1 / 3 (33%)'],
  ])('%d of %d is %s', (grade, maxGrade, text) => expect(formatGrade(grade, maxGrade)).toBe(text))
})

describe('coverageProblem', () => {
  it.each([[null], [{ fromWeek: 1 }], [{ fromWeek: 3, toWeek: 3 }], [{ fromWeek: 2, toWeek: 8 }]])('accepts %j', (coverage) => {
    expect(coverageProblem(coverage)).toBeNull()
  })
  it.each([[{ fromWeek: 0 }], [{ fromWeek: 5, toWeek: 4 }]])('refuses %j', (coverage) => {
    expect(coverageProblem(coverage)?.message).toBe('The last week must not be before the first')
  })
})
