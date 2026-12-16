/** D-030 checks shared by both data sources, so their refusals read the same. */
import { describe, expect, it } from 'vitest'
import { coverageProblem, studentItemProblem } from '@/lib/studentItems'

describe('studentItemProblem', () => {
  const graded = (item: { status: string }) => item.status === 'graded'
  it('allows the student’s own, ungraded items', () => {
    expect(studentItemProblem({ source: 'student', status: 'not_started' } as const, 'Assignment', graded)).toBeNull()
  })
  it('refuses Moodle items, then graded ones', () => {
    expect(studentItemProblem({ source: 'moodle', status: 'graded' } as const, 'Exam', graded)?.message).toBe(
      'This exam comes from Moodle, so it can’t be edited or deleted here.',
    )
    expect(studentItemProblem({ source: 'student', status: 'graded' } as const, 'Project', graded)?.message).toBe(
      'This project has been graded, so it can’t be edited or deleted.',
    )
  })
})

describe('coverageProblem', () => {
  it.each([[null], [{ fromWeek: 1 }], [{ fromWeek: 3, toWeek: 3 }], [{ fromWeek: 2, toWeek: 8 }]])('accepts %j', (coverage) => {
    expect(coverageProblem(coverage)).toBeNull()
  })
  it.each([[{ fromWeek: 0 }], [{ fromWeek: 5, toWeek: 4 }]])('refuses %j', (coverage) => {
    expect(coverageProblem(coverage)?.message).toBe('The last week must not be before the first')
  })
})
