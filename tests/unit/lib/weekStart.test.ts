/**
 * The student's week start (D-069): Saturday, Sunday or Monday, at 00:00 in the student's own zone
 * (D-068), never at UTC midnight. For every week start: "this week", the 25% pace grace period,
 * weekly targets, teaching weeks, the month grid's columns and the weekday order.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { monthWeeks, teachingWeekBounds, teachingWeekNumber, teachingWeekOne } from '@/lib/academicCalendar'
import { fractionOfWeekElapsed, getPaceStatus, PACE_GRACE_WEEK_FRACTION } from '@/lib/coursePace'
import { selectWeeklyProgress } from '@/lib/courseWeek'
import { buildCourseLookup } from '@/lib/courses'
import { addDays, dayParts, startOfWeek } from '@/lib/dates'
import { sortWeekdays } from '@/lib/sessionSeries'
import { horizonEnd } from '@/lib/studyPlan'
import { resetTimeZone, setTimeZone, zonedTime } from '@/lib/timeZone'
import {
  getWeekStart,
  localeWeekStart,
  orderedWeekdays,
  resetWeekStart,
  setWeekStart,
  WEEK_STARTS,
} from '@/lib/weekStart'
import type { StudyProgress, WeekStart } from '@/types'
import { course, session } from '../factories'

const ZONES = ['Asia/Amman', 'Europe/Berlin', 'America/Los_Angeles', 'Pacific/Auckland'] as const
/** JavaScript weekday (0 = Sunday) of each week start. */
const FIRST_DAY: Record<WeekStart, number> = { saturday: 6, sunday: 0, monday: 1 }

/** Wall time in `zone`: monthIndex is 0-based (11 = December). */
const at = (zone: string, day: number, hour = 0, minute = 0, monthIndex = 11) =>
  zonedTime(2026, monthIndex, day, hour, minute, 0, 0, zone)

afterEach(() => {
  resetWeekStart()
  resetTimeZone()
  vi.unstubAllGlobals()
})

describe('the default week start comes from the browser’s locale', () => {
  it.each([
    ['en-GB', 'monday'],
    ['de-DE', 'monday'],
    ['en-US', 'sunday'],
    ['he-IL', 'sunday'],
    ['ar-JO', 'saturday'],
    ['fa-IR', 'saturday'],
    ['dv-MV', 'monday'], // Friday in the Maldives: not one of the three, so Monday
    ['not a locale!', 'monday'],
  ])('%s → %s', (locale, start) => {
    expect(localeWeekStart(locale)).toBe(start)
  })

  it('the tests run in en-GB, so the active week start starts as Monday', () => {
    expect(getWeekStart()).toBe('monday')
  })

  it('ignores a value that isn’t a week start, and remembers a valid one on this device', () => {
    const items = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    })
    setWeekStart('friday' as WeekStart)
    expect(getWeekStart()).toBe('monday')
    setWeekStart('saturday')
    expect(getWeekStart()).toBe('saturday')
    expect(localStorage.getItem('scholara-week-start')).toBe('saturday')
    resetWeekStart()
    expect(localStorage.getItem('scholara-week-start')).toBeNull()
  })
})

describe('the weekday order follows the week start', () => {
  it.each<[WeekStart, string[]]>([
    ['saturday', ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday']],
    ['sunday', ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']],
    ['monday', ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']],
  ])('%s first', (start, days) => {
    expect(orderedWeekdays(start)).toEqual(days)
    setWeekStart(start)
    expect(sortWeekdays(['friday', 'monday', 'saturday', 'sunday'])).toEqual(days.filter((day) => ['friday', 'monday', 'saturday', 'sunday'].includes(day)))
  })
})

describe.each(WEEK_STARTS)('a week that starts on %s', (start) => {
  it.each(ZONES)('starts at 00:00 on that day in %s, not at UTC midnight', (zone) => {
    setTimeZone(zone)
    setWeekStart(start)
    // Wednesday 9 December 2026, 09:00 in the student's zone
    const now = at(zone, 9, 9)
    const weekStart = startOfWeek(now)
    expect(dayParts(weekStart)).toMatchObject({ weekday: FIRST_DAY[start], hour: 0, minute: 0 })
    expect(weekStart.getTime()).toBe(at(zone, { saturday: 5, sunday: 6, monday: 7 }[start]).getTime())
    // One minute before it is the week before; the first minute is this week
    expect(startOfWeek(new Date(weekStart.getTime() - 60_000)).getTime()).toBe(addDays(weekStart, -7).getTime())
    expect(startOfWeek(weekStart).getTime()).toBe(weekStart.getTime())
  })

  it.each(ZONES)('the 25%% pace grace period runs from that moment in %s', (zone) => {
    setTimeZone(zone)
    setWeekStart(start)
    const weekStart = startOfWeek(at(zone, 9, 9))
    const graceEnd = new Date(weekStart.getTime() + PACE_GRACE_WEEK_FRACTION * 7 * 86_400_000)
    const justAfterStart = new Date(weekStart.getTime() + 60_000)
    expect(fractionOfWeekElapsed(justAfterStart)).toBeCloseTo(0, 3)
    // 3 h short, nothing due soon: on track during the grace period, "Needs time" after it
    expect(getPaceStatus(0, 3, null, justAfterStart)).toBe('on_track')
    expect(getPaceStatus(0, 3, null, new Date(graceEnd.getTime() - 60_000))).toBe('on_track')
    expect(getPaceStatus(0, 3, null, new Date(graceEnd.getTime() + 60_000))).toBe('behind')
    // The last minute of the week before is nearly the whole week, so no grace
    expect(fractionOfWeekElapsed(new Date(weekStart.getTime() - 60_000))).toBeGreaterThan(0.99)
  })

  it.each(ZONES)('weekly targets count the hours from that moment in %s', (zone) => {
    setTimeZone(zone)
    setWeekStart(start)
    const now = at(zone, 9, 9)
    const weekStart = startOfWeek(now)
    const completed = (id: string, startTime: Date) =>
      session({ id, status: 'completed', start: startTime.toISOString(), end: new Date(startTime.getTime() + 3_600_000).toISOString() })
    const progress: StudyProgress[] = [
      { courseId: 'c1', weeklyGoalHours: 4, totalHoursStudied: 0, topicsCompleted: 0, totalTopics: 0, currentGrade: 0, weeklyHistory: [] },
    ]
    const sessions = [
      completed('before', new Date(weekStart.getTime() - 90 * 60_000)), // ends 30 min before the week starts
      completed('first', weekStart),
      completed('later', addDays(weekStart, 2)),
    ]
    const [row] = selectWeeklyProgress(progress, sessions, buildCourseLookup([course({ id: 'c1' })]), now)
    expect(row.hoursDone).toBe(2)
  })

  it('teaching weeks start on that day, also from a stored Monday (`teaching_week_one`)', () => {
    setTimeZone('Asia/Amman')
    setWeekStart(start)
    const storedMonday = at('Asia/Amman', 7) // Monday 7 Dec
    const weekOne = startOfWeek(storedMonday)
    expect(teachingWeekNumber(at('Asia/Amman', 7, 9), storedMonday)).toBe(1)
    expect(teachingWeekNumber(addDays(weekOne, 7), storedMonday)).toBe(2)
    expect(teachingWeekNumber(new Date(weekOne.getTime() - 60_000), storedMonday)).toBe(0)
    expect(teachingWeekBounds(2, storedMonday)).toEqual({
      start: { saturday: '2026-12-12', sunday: '2026-12-13', monday: '2026-12-14' }[start],
      end: { saturday: '2026-12-18', sunday: '2026-12-19', monday: '2026-12-20' }[start],
    })
    // Week 1 is the week that contains "classes start" (Wednesday 16 Sep 2026)
    const fromCalendar = teachingWeekOne([{ category: 'classes_start', start: '2026-09-16' }])
    expect(dayParts(fromCalendar!)).toMatchObject({ weekday: FIRST_DAY[start], hour: 0 })
  })

  it('the month grid’s rows start on that day, and "this week" in Plan for me ends at the next one', () => {
    setTimeZone('Pacific/Auckland')
    setWeekStart(start)
    const weeks = monthWeeks(2026, 11)
    expect(weeks.every((days) => dayParts(days[0]).weekday === FIRST_DAY[start])).toBe(true)
    expect(weeks.flat().some((day) => dayParts(day).day === 1 && dayParts(day).monthIndex === 11)).toBe(true)
    const now = at('Pacific/Auckland', 9, 9)
    expect(horizonEnd('week', now)?.getTime()).toBe(addDays(startOfWeek(now), 7).getTime())
  })
})

describe('daylight saving', () => {
  it('a week with the Berlin spring change is an hour shorter, and still ends at 00:00 on the first day', () => {
    setTimeZone('Europe/Berlin')
    setWeekStart('saturday')
    // Summer time starts on Sunday 29 March 2026: the week from Saturday 28 March has 167 hours
    const weekStart = at('Europe/Berlin', 28, 0, 0, 2)
    const nextWeek = addDays(weekStart, 7)
    expect(dayParts(nextWeek)).toMatchObject({ weekday: 6, hour: 0, day: 4, monthIndex: 3 })
    expect((nextWeek.getTime() - weekStart.getTime()) / 3_600_000).toBe(167)
    expect(fractionOfWeekElapsed(new Date(nextWeek.getTime() - 60_000))).toBeGreaterThan(0.999)
    expect(fractionOfWeekElapsed(new Date(nextWeek.getTime() - 60_000))).toBeLessThanOrEqual(1)
  })
})
