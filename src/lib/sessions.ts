/** Study-session helpers shared across pages (D-035). Pure functions. */
import type { BadgeTone } from '@/components/ui/Badge'
import { formatDuration, hoursBetween } from '@/lib/dates'
import type { StudySession, StudySessionStatus } from '@/types'

/** Shortest and longest study session (planner, session form, "Add to Study Planner"). */
export const MIN_SESSION_MINUTES = 15
export const MAX_SESSION_MINUTES = 6 * 60

/** Session length choices: 15 min, 30 min, … 6 h. */
export const DURATION_OPTIONS = Array.from(
  { length: MAX_SESSION_MINUTES / MIN_SESSION_MINUTES },
  (_, index) => (index + 1) * MIN_SESSION_MINUTES,
).map((minutes) => ({ value: String(minutes), label: formatDuration(minutes) }))

/** A session must end after it starts (checked by both data sources; the database checks it too). */
export function hasValidTimes(session: Pick<StudySession, 'start' | 'end'>): boolean {
  return new Date(session.end).getTime() > new Date(session.start).getTime()
}

export const SESSION_TIMES_INVALID = 'A session must end after it starts'

/** Status a session returns to when "completed" is unticked. */
export function statusWhenNotCompleted(session: StudySession, now: Date): StudySessionStatus {
  return new Date(session.end) < now ? 'missed' : 'planned'
}

export function isSessionInProgress(session: StudySession, now: Date): boolean {
  return session.status === 'planned' && new Date(session.start) <= now && now < new Date(session.end)
}

export function sessionHours(session: StudySession): number {
  return hoursBetween(session.start, session.end)
}

/** Completion status shown for a session: the stored status, or "Now" while a planned session is running. */
export function sessionStatusBadge(session: StudySession, now: Date): { label: string; tone: BadgeTone } {
  if (session.status === 'completed') return { label: 'Completed', tone: 'success' }
  if (session.status === 'missed') return { label: 'Missed', tone: 'warning' }
  if (isSessionInProgress(session, now)) return { label: 'Now', tone: 'primary' }
  return { label: 'Planned', tone: 'neutral' }
}
