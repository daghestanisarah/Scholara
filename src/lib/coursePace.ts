/**
 * Weekly study pace per course: "are you where you should be by today?"
 * Pure functions only (no React, no data loading), so they are easy to test
 * and can be reused by other pages later (e.g. My Courses, Study Planner).
 */
import { startOfWeek } from './dates'

export type PaceStatus = 'at_risk' | 'behind' | 'on_track'

export const PACE_STATUS_LABEL: Record<PaceStatus, string> = {
  at_risk: 'At risk',
  behind: 'Behind',
  on_track: 'On track',
}

/** Lower number = shown first when sorting by risk. */
const PACE_STATUS_RANK: Record<PaceStatus, number> = { at_risk: 0, behind: 1, on_track: 2 }

/** Behind AND the next deadline is this many days away or fewer → "At risk". */
export const AT_RISK_WITHIN_DAYS = 3

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/**
 * How much of the current Monday–Sunday week has passed, from 0 to 1.
 * Monday 00:00 → 0, Thursday 12:00 → 0.5, Sunday 23:59 → ~1.
 */
export function fractionOfWeekElapsed(now: Date): number {
  const elapsedMs = now.getTime() - startOfWeek(now).getTime()
  return Math.max(0, Math.min(1, elapsedMs / WEEK_MS))
}

/** Hours the student should have studied by `now` to finish the target evenly over the week. */
export function expectedHoursByNow(hoursTarget: number, now: Date): number {
  return hoursTarget * fractionOfWeekElapsed(now)
}

/**
 * The status rule for one course.
 * - On track: studied at least the expected hours.
 * - Behind:   studied less than expected.
 * - At risk:  behind AND the next deadline is within 3 days (inclusive).
 * `daysUntilDeadline` is null when the course has no upcoming deadline,
 * so such a course can be Behind but never At risk.
 */
export function getPaceStatus(hoursDone: number, expectedHours: number, daysUntilDeadline: number | null): PaceStatus {
  if (hoursDone >= expectedHours) return 'on_track'
  if (daysUntilDeadline !== null && daysUntilDeadline <= AT_RISK_WITHIN_DAYS) return 'at_risk'
  return 'behind'
}

/**
 * Risk score used to order courses that share the same status.
 *
 *   deficitRatio      = max(0, expected − done) / target   → how far behind, relative to the course's own goal
 *   urgencyMultiplier = 1 + 7 / (daysUntil + 1)           → closer deadline = bigger multiplier
 *                                                           (due today ×8, in 6 days ×2, no deadline ×1)
 *   riskScore         = deficitRatio × urgencyMultiplier
 *
 * A bigger study gap combined with a closer deadline gives a higher score.
 */
export function getRiskScore(
  hoursDone: number,
  expectedHours: number,
  hoursTarget: number,
  daysUntilDeadline: number | null,
): number {
  if (hoursTarget <= 0) return 0
  const deficitRatio = Math.max(0, expectedHours - hoursDone) / hoursTarget
  const urgencyMultiplier = daysUntilDeadline === null ? 1 : 1 + 7 / (Math.max(0, daysUntilDeadline) + 1)
  return deficitRatio * urgencyMultiplier
}

/** Sort comparator: At risk → Behind → On track, then highest risk score first. */
export function compareByRisk(
  a: { status: PaceStatus; riskScore: number },
  b: { status: PaceStatus; riskScore: number },
): number {
  return PACE_STATUS_RANK[a.status] - PACE_STATUS_RANK[b.status] || b.riskScore - a.riskScore
}
