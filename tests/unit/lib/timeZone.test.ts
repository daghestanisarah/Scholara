/**
 * The student's time zone (D-068): wall time ↔ point in time, the date helpers in four zones, a
 * deadline that crosses midnight, the daylight-saving days in Berlin (29 Mar and 25 Oct 2026) and
 * the device notice. Tests run in Asia/Amman (vitest config); each test sets the student's zone.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseDateOnly, teachingWeekNumber, toDateOnly } from '@/lib/academicCalendar'
import {
  addDays,
  atMinutes,
  calendarDaysBetween,
  dayParts,
  formatClock,
  formatDate,
  formatTime,
  formatTimeRange,
  getGreeting,
  minutesOfDay,
  parseDateInputValue,
  startOfDay,
  startOfWeek,
  toDateInputValue,
} from '@/lib/dates'
import { expandSeries } from '@/lib/sessionSeries'
import {
  deviceTimeZone,
  getTimeZone,
  isKnownTimeZone,
  keepStudentTimeZone,
  offsetMinutes,
  resetTimeZone,
  setTimeZone,
  shouldShowTimeZoneNotice,
  timeZoneLabel,
  wallTime,
  zonedTime,
} from '@/lib/timeZone'
import { NOW } from '../../now'

const ZONES = ['Asia/Amman', 'Europe/Berlin', 'America/Los_Angeles', 'Pacific/Auckland'] as const
const iso = (date: Date) => date.toISOString()

/** A tiny localStorage for the node environment. */
function stubStorage() {
  const items = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  })
}

afterEach(() => {
  resetTimeZone()
  vi.unstubAllGlobals()
})

describe('wall time ↔ point in time', () => {
  it('23:59 on 20 Dec 2026 in each zone', () => {
    expect(iso(zonedTime(2026, 11, 20, 23, 59, 0, 0, 'Asia/Amman'))).toBe('2026-12-20T20:59:00.000Z')
    expect(iso(zonedTime(2026, 11, 20, 23, 59, 0, 0, 'Europe/Berlin'))).toBe('2026-12-20T22:59:00.000Z')
    expect(iso(zonedTime(2026, 11, 20, 23, 59, 0, 0, 'America/Los_Angeles'))).toBe('2026-12-21T07:59:00.000Z')
    expect(iso(zonedTime(2026, 11, 20, 23, 59, 0, 0, 'Pacific/Auckland'))).toBe('2026-12-20T10:59:00.000Z')
    for (const zone of ZONES) {
      expect(wallTime(zonedTime(2026, 11, 20, 23, 59, 0, 0, zone), zone)).toMatchObject({ year: 2026, monthIndex: 11, day: 20, hour: 23, minute: 59 })
    }
  })

  it('offsets, in winter and summer', () => {
    expect(offsetMinutes(Date.UTC(2026, 11, 9), 'Asia/Amman')).toBe(180)
    expect(offsetMinutes(Date.UTC(2026, 11, 9), 'Europe/Berlin')).toBe(60)
    expect(offsetMinutes(Date.UTC(2026, 6, 9), 'Europe/Berlin')).toBe(120)
    expect(offsetMinutes(Date.UTC(2026, 11, 9), 'America/Los_Angeles')).toBe(-480)
    expect(offsetMinutes(Date.UTC(2026, 11, 9), 'Pacific/Auckland')).toBe(780) // summer there
    expect(timeZoneLabel('America/Los_Angeles', NOW)).toBe('Los Angeles (GMT−8)')
    expect(timeZoneLabel('Asia/Kolkata', NOW)).toBe('Kolkata (GMT+5:30)')
  })

  it('Berlin, 29 Mar 2026: 02:30 doesn’t exist (clocks jump to 03:00) and moves forward by the jump', () => {
    expect(iso(zonedTime(2026, 2, 29, 2, 30, 0, 0, 'Europe/Berlin'))).toBe('2026-03-29T01:30:00.000Z') // 03:30 CEST
    expect(iso(zonedTime(2026, 2, 29, 1, 30, 0, 0, 'Europe/Berlin'))).toBe('2026-03-29T00:30:00.000Z') // 01:30 CET
    expect(iso(zonedTime(2026, 2, 29, 3, 30, 0, 0, 'Europe/Berlin'))).toBe('2026-03-29T01:30:00.000Z') // 03:30 CEST
  })

  it('Berlin, 25 Oct 2026: 02:30 happens twice (clocks go back); the first one counts', () => {
    expect(iso(zonedTime(2026, 9, 25, 2, 30, 0, 0, 'Europe/Berlin'))).toBe('2026-10-25T00:30:00.000Z') // 02:30 CEST
    expect(wallTime(new Date('2026-10-25T01:30:00Z'), 'Europe/Berlin')).toMatchObject({ hour: 2, minute: 30 }) // the second 02:30 (CET)
  })

  it('knows real zone names only, and the active zone ignores unknown ones', () => {
    expect(isKnownTimeZone('Europe/Berlin')).toBe(true)
    expect(isKnownTimeZone('Mars/Olympus')).toBe(false)
    expect(isKnownTimeZone('')).toBe(false)
    setTimeZone('Europe/Berlin')
    setTimeZone('Mars/Olympus')
    expect(getTimeZone()).toBe('Europe/Berlin')
    resetTimeZone()
    expect(getTimeZone()).toBe(deviceTimeZone()) // the tests' device: Asia/Amman
    expect(deviceTimeZone()).toBe('Asia/Amman')
  })
})

describe('the date helpers use the student’s zone, not the device’s', () => {
  // NOW = Wed 9 Dec 2026 09:00 in Amman = 06:00 UTC
  it('"today" and the time of day at the frozen NOW, in each zone', () => {
    const expected = {
      'Asia/Amman': { day: 9, hour: 9, greeting: 'Good morning' },
      'Europe/Berlin': { day: 9, hour: 7, greeting: 'Good morning' },
      'America/Los_Angeles': { day: 8, hour: 22, greeting: 'Good evening' },
      'Pacific/Auckland': { day: 9, hour: 19, greeting: 'Good evening' },
    }
    for (const zone of ZONES) {
      setTimeZone(zone)
      expect(dayParts(NOW), zone).toMatchObject({ day: expected[zone].day, hour: expected[zone].hour })
      expect(getGreeting(NOW), zone).toBe(expected[zone].greeting)
      expect(minutesOfDay(startOfDay(NOW)), zone).toBe(0)
      expect(toDateInputValue(NOW), zone).toBe(`2026-12-0${expected[zone].day}`)
    }
  })

  it('a deadline at 23:59 that crosses midnight elsewhere is still "due today" in the student’s zone', () => {
    // Entered in Amman: 9 Dec 23:59 there (20:59 UTC)
    setTimeZone('Asia/Amman')
    const due = parseDateInputValue('2026-12-09', 23 * 60 + 59)!
    expect(iso(due)).toBe('2026-12-09T20:59:00.000Z')
    expect(calendarDaysBetween(NOW, due)).toBe(0)
    expect(formatTime(due)).toBe('23:59')
    // The same point in time for a student in Auckland is 10 Dec 09:59: due tomorrow there
    setTimeZone('Pacific/Auckland')
    expect(calendarDaysBetween(NOW, due)).toBe(1)
    expect(formatTime(due)).toBe('09:59')
    // In Los Angeles it is 9 Dec 12:59, and NOW is still 8 Dec there
    setTimeZone('America/Los_Angeles')
    expect(calendarDaysBetween(NOW, due)).toBe(1)
    // A deadline typed in Los Angeles stays 23:59 on its day there
    const typedThere = parseDateInputValue('2026-12-20', 23 * 60 + 59)!
    expect(iso(typedThere)).toBe('2026-12-21T07:59:00.000Z')
    expect(formatDate(typedThere)).toBe('20 Dec 2026')
  })

  it('a date-only value is the same calendar day in every zone (never shifts a day)', () => {
    for (const zone of ZONES) {
      setTimeZone(zone)
      expect(toDateOnly(parseDateOnly('2026-12-20')), zone).toBe('2026-12-20')
      expect(dayParts(parseDateOnly('2027-01-01')), zone).toMatchObject({ year: 2027, monthIndex: 0, day: 1, hour: 0 })
    }
    expect(parseDateInputValue('2026-02-30')).toBeNull()
  })

  it('weeks start on Monday 00:00 in the student’s zone; teaching weeks count from there', () => {
    for (const zone of ZONES) {
      setTimeZone(zone)
      const monday = startOfWeek(NOW)
      expect(dayParts(monday), zone).toMatchObject({ weekday: 1, hour: 0, minute: 0 })
      expect(teachingWeekNumber(NOW, addDays(monday, -70)), zone).toBe(11)
    }
    setTimeZone('America/Los_Angeles')
    expect(toDateOnly(startOfWeek(NOW))).toBe('2026-12-07') // still Tuesday 8 Dec there
  })

  it('across the change to summer time in Berlin, a day is still one day and the clock time stays', () => {
    setTimeZone('Europe/Berlin')
    const saturday = parseDateInputValue('2026-03-28', 18 * 60)!
    const sunday = addDays(saturday, 1)
    expect(formatTime(sunday)).toBe('18:00')
    expect(sunday.getTime() - saturday.getTime()).toBe(23 * 3_600_000) // the day has 23 hours
    expect(calendarDaysBetween(saturday, sunday)).toBe(1)
    expect(minutesOfDay(atMinutes(sunday, 150))).toBe(210) // 02:30 doesn't exist: 03:30
    expect(formatTimeRange(sunday, addDays(sunday, 0))).toBe('18:00')
  })

  it('a weekly session keeps its clock time across both changes in Berlin', () => {
    setTimeZone('Europe/Berlin')
    const start = parseDateInputValue('2026-03-23', 18 * 60)! // Monday before summer time
    const { occurrences } = expandSeries(
      { start, end: new Date(start.getTime() + 3_600_000) },
      { interval: 1, weekdays: ['monday'], until: '2026-11-02', skipNoClassDays: false },
      [],
    )
    expect(occurrences.length).toBe(33)
    for (const occurrence of occurrences) {
      expect(formatTimeRange(occurrence.start, occurrence.end), occurrence.slot).toBe('18:00–19:00')
    }
    expect(iso(occurrences[0]!.start)).toBe('2026-03-23T17:00:00.000Z') // CET
    expect(iso(occurrences[1]!.start)).toBe('2026-03-30T16:00:00.000Z') // CEST
    expect(iso(occurrences.at(-1)!.start)).toBe('2026-11-02T17:00:00.000Z') // CET again
  })

  it('clock labels follow the locale (24 hours in the tests’ en-GB)', () => {
    expect(formatClock(7 * 60)).toBe('07:00')
    expect(formatClock(18 * 60 + 30)).toBe('18:30')
    expect(formatClock(24 * 60)).toBe('24:00')
  })
})

describe('the device notice (D-068)', () => {
  it('shows while the device’s zone differs, until "Keep" on this device; a new trip shows it again', () => {
    stubStorage()
    expect(shouldShowTimeZoneNotice('Asia/Amman', 'Asia/Amman')).toBe(false)
    expect(shouldShowTimeZoneNotice('Asia/Amman', 'Europe/Berlin')).toBe(true)
    keepStudentTimeZone('Europe/Berlin')
    expect(shouldShowTimeZoneNotice('Asia/Amman', 'Europe/Berlin')).toBe(false)
    expect(shouldShowTimeZoneNotice('Asia/Amman', 'America/Los_Angeles')).toBe(true)
  })

  it('without storage (blocked) it still works: shown, and "Keep" doesn’t throw', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    })
    expect(shouldShowTimeZoneNotice('Asia/Amman', 'Europe/Berlin')).toBe(true)
    expect(() => keepStudentTimeZone('Europe/Berlin')).not.toThrow()
    expect(() => setTimeZone('Europe/Berlin')).not.toThrow()
  })

  it('remembers the student’s zone on this device for the next visit', () => {
    stubStorage()
    setTimeZone('Pacific/Auckland')
    expect(localStorage.getItem('scholara-time-zone')).toBe('Pacific/Auckland')
    resetTimeZone()
    expect(localStorage.getItem('scholara-time-zone')).toBeNull()
  })
})
