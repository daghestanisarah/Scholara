/**
 * Calendar maths for the Study Planner: time ranges, snapping, positions,
 * overlaps and side-by-side lanes. Pure functions only (no React).
 */
import { addDays, startOfDay, toDate } from '@/lib/dates'
import type { ID, ISODateString, StudySession } from '@/types'

export const MINUTES_PER_DAY = 24 * 60

/** Height of one hour in the calendar grid, in pixels. */
export const HOUR_HEIGHT_PX = 56

/** Dragging, resizing and clicking snap to this many minutes. */
export const SNAP_MINUTES = 15

/** Shortest and longest session the planner allows (defined in lib/sessions.ts). */
export { MAX_SESSION_MINUTES, MIN_SESSION_MINUTES } from '@/lib/sessions'

/** Length of a new session when the item has no estimate (and the cap when it does). */
export const DEFAULT_SESSION_MINUTES = 60
export const MAX_DEFAULT_SESSION_MINUTES = 120

/** Visible hours of the calendar, e.g. 7 → 22 means 07:00 to 22:00. */
export interface HourRange {
  startHour: number
  endHour: number
}

export const DEFAULT_HOUR_RANGE: HourRange = { startHour: 7, endHour: 22 }

export function rangeHours(range: HourRange): number {
  return range.endHour - range.startHour
}

/** Rounds minutes to the nearest snap step. */
export function snapMinutes(minutes: number, step = SNAP_MINUTES): number {
  return Math.round(minutes / step) * step
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/** Minutes since local midnight: 18:30 → 1110. */
export function minutesOfDay(value: ISODateString | Date): number {
  const date = toDate(value)
  return date.getHours() * 60 + date.getMinutes()
}

/** `day` (any time) at `minutes` after its midnight. 1440 = next midnight. */
export function atMinutes(day: Date, minutes: number): Date {
  const date = startOfDay(day)
  date.setMinutes(minutes)
  return date
}

export function durationMinutes(session: Pick<StudySession, 'start' | 'end'>): number {
  return Math.round((toDate(session.end).getTime() - toDate(session.start).getTime()) / 60_000)
}

/** The 7 days (Mon → Sun) of the week starting at `weekStart`. */
export function weekDays(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index))
}

/** Index 0–6 of the day in the week, or -1 if the date isn't in it. */
export function dayIndexInWeek(value: ISODateString | Date, weekStart: Date): number {
  const index = Math.round((startOfDay(value).getTime() - weekStart.getTime()) / 86_400_000)
  return index >= 0 && index < 7 ? index : -1
}

/** "30 Nov – 6 Dec 2026" (or "28 Dec 2026 – 3 Jan 2027" across years) */
export function formatWeekRange(weekStart: Date): string {
  const end = addDays(weekStart, 6)
  const sameYear = weekStart.getFullYear() === end.getFullYear()
  const first = weekStart.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
  const last = end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  return `${first} – ${last}`
}

/** "07:00" for an hour of the day (24 → "24:00"). */
export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`
}

// ── Positions ─────────────────────────────────────────────────────────

export interface BlockPosition {
  /** Pixels from the top of the visible range. */
  top: number
  height: number
  /** The session starts before / ends after the visible hours (drawn clipped). */
  clippedTop: boolean
  clippedBottom: boolean
}

/**
 * Where a block from `startMinutes` lasting `minutes` sits in the visible range.
 * Null if it is completely outside the visible hours.
 */
export function blockPosition(startMinutes: number, minutes: number, range: HourRange): BlockPosition | null {
  const rangeStart = range.startHour * 60
  const rangeEnd = range.endHour * 60
  const endMinutes = startMinutes + minutes
  if (endMinutes <= rangeStart || startMinutes >= rangeEnd) return null
  const visibleStart = Math.max(startMinutes, rangeStart)
  const visibleEnd = Math.min(endMinutes, rangeEnd)
  return {
    top: ((visibleStart - rangeStart) / 60) * HOUR_HEIGHT_PX,
    height: ((visibleEnd - visibleStart) / 60) * HOUR_HEIGHT_PX,
    clippedTop: startMinutes < rangeStart,
    clippedBottom: endMinutes > rangeEnd,
  }
}

/** Minutes since midnight at a vertical pixel offset from the top of the grid. */
export function minutesAtOffset(offsetY: number, range: HourRange): number {
  return range.startHour * 60 + (offsetY / HOUR_HEIGHT_PX) * 60
}

// ── Overlaps ──────────────────────────────────────────────────────────

export interface TimeSpan {
  /** Set for an existing session, so it isn't compared with itself. */
  id?: ID
  start: ISODateString | Date
  end: ISODateString | Date
}

function spansOverlap(a: TimeSpan, b: TimeSpan): boolean {
  return toDate(a.start) < toDate(b.end) && toDate(b.start) < toDate(a.end)
}

/** Sessions (other than the span itself) that overlap `span`, in time order. */
export function findConflicts(span: TimeSpan, sessions: StudySession[]): StudySession[] {
  return sessions
    .filter((session) => session.id !== span.id && spansOverlap(span, session))
    .sort((a, b) => a.start.localeCompare(b.start))
}

/** IDs of every session that overlaps at least one other session. */
export function overlappingIds(sessions: StudySession[]): Set<ID> {
  const sorted = [...sessions].sort((a, b) => a.start.localeCompare(b.start))
  const ids = new Set<ID>()
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length && sorted[j].start < sorted[i].end; j++) {
      if (spansOverlap(sorted[i], sorted[j])) {
        ids.add(sorted[i].id)
        ids.add(sorted[j].id)
      }
    }
  }
  return ids
}

export interface Lane {
  /** 0-based column of the block inside its group of overlapping sessions. */
  index: number
  /** How many columns that group needs. 1 = no overlap. */
  count: number
}

/**
 * Places overlapping sessions of one day side by side (like a calendar app):
 * each group of overlapping sessions is split into as few columns as possible.
 */
export function layoutLanes(sessions: StudySession[]): Map<ID, Lane> {
  const sorted = [...sessions].sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end))
  const lanes = new Map<ID, Lane>()
  let group: { id: ID; index: number }[] = []
  let laneEnds: string[] = []
  let groupEnd = ''

  const closeGroup = () => {
    for (const { id, index } of group) lanes.set(id, { index, count: laneEnds.length })
    group = []
    laneEnds = []
  }

  for (const session of sorted) {
    if (group.length > 0 && session.start >= groupEnd) closeGroup()
    let index = laneEnds.findIndex((end) => end <= session.start)
    if (index === -1) {
      index = laneEnds.length
      laneEnds.push(session.end)
    } else {
      laneEnds[index] = session.end
    }
    group.push({ id: session.id, index })
    groupEnd = group.length === 1 || session.end > groupEnd ? session.end : groupEnd
  }
  closeGroup()
  return lanes
}

/** What a session's overlap warning says (D-039): another session, a class, or both. Null = no overlap. */
export function overlapLabel(withSession: boolean, withClass: boolean): string | null {
  if (withSession && withClass) return 'Overlaps another session and a class'
  if (withSession) return 'Overlaps another session'
  if (withClass) return 'Overlaps a class'
  return null
}

/** "another session", "2 sessions", "a class", "another session and a class", … */
export function overlapWhat(sessionCount: number, classCount: number): string {
  const sessions = sessionCount === 0 ? null : sessionCount === 1 ? 'another session' : `${sessionCount} sessions`
  const classes = classCount === 0 ? null : classCount === 1 ? 'a class' : `${classCount} classes`
  return [sessions, classes].filter(Boolean).join(' and ')
}
