/**
 * The student's first day of the week (D-069): Saturday, Sunday or Monday. `startOfWeek` in
 * `lib/dates` reads it from here, so "this week", weekly targets, the pace grace period, teaching
 * weeks and the planner's and month grid's columns all start on that day, in the student's zone.
 * Works like the active time zone (`lib/timeZone.ts`): set from the student's preferences and
 * remembered on this device, so the first render already uses it.
 */
import type { Weekday, WeekStart } from '@/types'
import { WEEKDAYS } from './studyTimes'

export const WEEK_STARTS: readonly WeekStart[] = ['saturday', 'sunday', 'monday']

export const WEEK_START_LABEL: Record<WeekStart, string> = {
  saturday: 'Saturday',
  sunday: 'Sunday',
  monday: 'Monday',
}

export function isWeekStart(value: unknown): value is WeekStart {
  return typeof value === 'string' && (WEEK_STARTS as readonly string[]).includes(value)
}

/** `Intl.Locale` week info: `getWeekInfo()` in newer browsers, the `weekInfo` property in older ones. */
interface LocaleWithWeekInfo {
  getWeekInfo?: () => { firstDay?: number }
  weekInfo?: { firstDay?: number }
}

/**
 * The first day of the week for a locale, from `Intl.Locale` week info (1 = Monday … 7 = Sunday).
 * Monday when the browser can't tell, or when the locale's first day is another one.
 */
export function localeWeekStart(locale?: string): WeekStart {
  try {
    const tag = locale ?? (typeof navigator === 'undefined' ? undefined : navigator.language)
    if (!tag) return 'monday'
    const info = new Intl.Locale(tag) as Intl.Locale & LocaleWithWeekInfo
    const firstDay = (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay
    if (firstDay === 6) return 'saturday'
    if (firstDay === 7) return 'sunday'
    return 'monday'
  } catch {
    return 'monday'
  }
}

// ── The active week start ─────────────────────────────────────────────

const STORAGE_KEY = 'scholara-week-start'

function storedWeekStart(): WeekStart | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return isWeekStart(value) ? value : null
  } catch {
    return null
  }
}

let active: WeekStart = storedWeekStart() ?? localeWeekStart()
const listeners = new Set<() => void>()

export function getWeekStart(): WeekStart {
  return active
}

/** Makes `start` the active week start (from the student's preferences) and remembers it here. */
export function setWeekStart(start: WeekStart): void {
  if (!isWeekStart(start)) return
  try {
    localStorage.setItem(STORAGE_KEY, start)
  } catch {
    // Storage blocked: it still applies for this visit
  }
  if (start === active) return
  active = start
  listeners.forEach((listener) => listener())
}

/** Back to the browser's default (signed out: the next account brings its own). */
export function resetWeekStart(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // nothing stored
  }
  const start = localeWeekStart()
  if (start === active) return
  active = start
  listeners.forEach((listener) => listener())
}

/** For `useSyncExternalStore`: called when the active week start changes. */
export function subscribeWeekStart(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// ── Weekday order ─────────────────────────────────────────────────────

/** JavaScript's weekday number (0 = Sunday … 6 = Saturday) of a week start. */
export function weekStartDay(start: WeekStart = active): number {
  return start === 'saturday' ? 6 : start === 'sunday' ? 0 : 1
}

/** The seven weekdays in the student's order: Sat → Fri, Sun → Sat or Mon → Sun. */
export function orderedWeekdays(start: WeekStart = active): Weekday[] {
  const first = WEEKDAYS.indexOf(start)
  return [...WEEKDAYS.slice(first), ...WEEKDAYS.slice(0, first)]
}
