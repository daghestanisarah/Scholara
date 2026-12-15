/** The Study Planner's deep links (D-051): `?week=` and `?session=`. */
import { describe, expect, it } from 'vitest'
import { parseWeekParam } from '@/features/planner/plannerLinks'
import { plannerWeekPath, sessionPath } from '@/routes/paths'

describe('parseWeekParam', () => {
  it('normalises any day to its Monday', () => {
    const wednesday = parseWeekParam('2026-12-16')
    expect(wednesday).toEqual(new Date(2026, 11, 14))
    expect(parseWeekParam('2026-12-20')).toEqual(new Date(2026, 11, 14)) // a Sunday belongs to the week before
    expect(parseWeekParam('2026-12-14')).toEqual(new Date(2026, 11, 14))
  })
  it('crosses month and year ends', () => {
    expect(parseWeekParam('2027-01-01')).toEqual(new Date(2026, 11, 28))
  })
  it('rejects values that are not real dates', () => {
    for (const value of ['', 'soon', '2026-13-01', '2026-02-30', '2026-2-3', '16-12-2026', '2026-12-16T10:00']) {
      expect(parseWeekParam(value)).toBe('invalid')
    }
  })
  it('is null without a value', () => {
    expect(parseWeekParam(null)).toBeNull()
  })
})

describe('planner paths', () => {
  it('links to a week by its local date', () => {
    expect(plannerWeekPath(new Date(2026, 11, 3, 23, 30))).toBe('/planner?week=2026-12-03')
  })
  it('links to a session, encoded', () => {
    expect(sessionPath('ss-3')).toBe('/planner?session=ss-3')
    expect(sessionPath('a b')).toBe('/planner?session=a%20b')
  })
})
