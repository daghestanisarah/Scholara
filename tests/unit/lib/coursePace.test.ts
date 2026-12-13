import { describe, expect, it } from 'vitest'
import {
  AT_RISK_WITHIN_DAYS, PACE_LATE_HOUR, PACE_STATUS_TONE, compareByRisk, expectedHoursByNow,
  fractionOfWeekElapsed, getPaceStatus, getRiskScore, paceSessionDay, paceStatusLabel,
} from '@/lib/coursePace'

// Fixed local times in the week of Monday 7 December 2026
const monday = new Date(2026, 11, 7, 0, 0)
const tuesday17 = new Date(2026, 11, 8, 17, 0) // 41 h in: still in the grace period (< 42 h = 25%)
const tuesday19 = new Date(2026, 11, 8, 19, 0) // 43 h in: grace period over
const thursdayNoon = new Date(2026, 11, 10, 12, 0)

describe('fractionOfWeekElapsed / expectedHoursByNow', () => {
  it('runs from 0 on Monday 00:00 to 0.5 on Thursday noon', () => {
    expect(fractionOfWeekElapsed(monday)).toBe(0)
    expect(fractionOfWeekElapsed(thursdayNoon)).toBeCloseTo(0.5)
    expect(fractionOfWeekElapsed(new Date(2026, 11, 13, 23, 59))).toBeCloseTo(1, 2)
  })
  it('spreads the target evenly over the week', () => {
    expect(expectedHoursByNow(6, thursdayNoon)).toBeCloseTo(3)
    expect(expectedHoursByNow(6, monday)).toBe(0)
  })
})

describe('getPaceStatus', () => {
  it('is on track when the gap is under half an hour', () => {
    expect(getPaceStatus(2.6, 3, 1, thursdayNoon)).toBe('on_track')
    expect(getPaceStatus(4, 3, 1, thursdayNoon)).toBe('on_track')
  })
  it('needs time when behind and nothing is due within 3 days', () => {
    expect(getPaceStatus(1, 3, AT_RISK_WITHIN_DAYS + 1, thursdayNoon)).toBe('behind')
    expect(getPaceStatus(1, 3, null, thursdayNoon)).toBe('behind')
  })
  it('says start today when behind and a deadline is within 3 days (inclusive, overdue counts)', () => {
    expect(getPaceStatus(1, 3, AT_RISK_WITHIN_DAYS, thursdayNoon)).toBe('at_risk')
    expect(getPaceStatus(1, 3, 0, thursdayNoon)).toBe('at_risk')
    expect(getPaceStatus(1, 3, -2, thursdayNoon)).toBe('at_risk')
  })
  it('grace period: nobody is behind before 25% of the week, unless something is due within a day', () => {
    expect(getPaceStatus(0, 3, 3, tuesday17)).toBe('on_track')
    expect(getPaceStatus(0, 3, null, tuesday17)).toBe('on_track')
    expect(getPaceStatus(0, 3, 1, tuesday17)).toBe('at_risk')
    expect(getPaceStatus(0, 3, -1, tuesday17)).toBe('at_risk')
    expect(getPaceStatus(0, 3, 3, tuesday19)).toBe('at_risk')
    expect(getPaceStatus(0, 3, 5, tuesday19)).toBe('behind')
  })
  it('without `now`, no grace period applies', () => {
    expect(getPaceStatus(0, 3, 5)).toBe('behind')
  })
})

describe('labels', () => {
  it('uses the student-facing wording', () => {
    expect(paceStatusLabel('on_track', thursdayNoon)).toBe('On track')
    expect(paceStatusLabel('behind', thursdayNoon)).toBe('Needs time')
    expect(paceStatusLabel('at_risk', thursdayNoon)).toBe('Start today')
  })
  it('reads "Start tomorrow" from 20:00', () => {
    expect(PACE_LATE_HOUR).toBe(20)
    expect(paceSessionDay(new Date(2026, 11, 9, 19, 59))).toBe('today')
    expect(paceSessionDay(new Date(2026, 11, 9, 20, 0))).toBe('tomorrow')
    expect(paceStatusLabel('at_risk', new Date(2026, 11, 9, 20, 0))).toBe('Start tomorrow')
    expect(paceStatusLabel('at_risk', new Date(2026, 11, 10, 0, 30))).toBe('Start today')
    expect(paceStatusLabel('behind', new Date(2026, 11, 9, 21, 0))).toBe('Needs time')
  })
  it('is never red', () => {
    expect(Object.values(PACE_STATUS_TONE)).not.toContain('danger')
    expect(PACE_STATUS_TONE).toEqual({ at_risk: 'warning', behind: 'neutral', on_track: 'text' })
  })
})

describe('risk score and order', () => {
  it('grows with the gap and with a closer deadline', () => {
    expect(getRiskScore(0, 2, 4, null)).toBeCloseTo(0.5)
    expect(getRiskScore(0, 2, 4, 0)).toBeCloseTo(4) // ×8 when due today
    expect(getRiskScore(0, 2, 4, 6)).toBeCloseTo(1) // ×2 in 6 days
    expect(getRiskScore(0, 2, 4, -3)).toBeCloseTo(4) // overdue counts as today
    expect(getRiskScore(3, 2, 4, 0)).toBe(0)
    expect(getRiskScore(0, 2, 0, 0)).toBe(0)
  })
  it('sorts Start today → Needs time → On track, then highest risk first', () => {
    const rows = [
      { name: 'ok', status: 'on_track' as const, riskScore: 9 },
      { name: 'behind-low', status: 'behind' as const, riskScore: 0.2 },
      { name: 'risk', status: 'at_risk' as const, riskScore: 0.1 },
      { name: 'behind-high', status: 'behind' as const, riskScore: 0.8 },
    ]
    expect([...rows].sort(compareByRisk).map((row) => row.name)).toEqual(['risk', 'behind-high', 'behind-low', 'ok'])
  })
})
