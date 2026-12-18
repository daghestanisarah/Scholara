/**
 * Weekly study pace per course: "are you where you should be by today?"
 * Pure functions only (no React, no data loading), so they are easy to test
 * and can be reused by other pages later (e.g. My Courses, Study Planner).
 */
import { addDays, dayParts, startOfWeek } from './dates'

export type PaceStatus = 'at_risk' | 'behind' | 'on_track'

/** What students see (D-032). The internal keys stay the same. */
export const PACE_STATUS_LABEL: Record<PaceStatus, string> = {
  at_risk: 'Start today',
  behind: 'Needs time',
  on_track: 'On track',
}

/** From this hour (the student's clock) "today" is nearly over, so "Start today" reads "Start tomorrow". */
export const PACE_LATE_HOUR = 20

/** "today", or "tomorrow" from 20:00: the day a study session can still realistically happen. */
export function paceSessionDay(now: Date): 'today' | 'tomorrow' {
  return dayParts(now).hour >= PACE_LATE_HOUR ? 'tomorrow' : 'today'
}

/**
 * The label students see for a status at this moment. Same status, tone and rule all day; only the
 * wording of "Start today" changes late in the evening. Every page that shows pace uses this.
 */
export function paceStatusLabel(status: PaceStatus, now: Date): string {
  return status === 'at_risk' ? `Start ${paceSessionDay(now)}` : PACE_STATUS_LABEL[status]
}

/**
 * How each status is shown, the same on the Overview, My Courses and Course Details (D-032):
 * On track = quiet muted text (no badge), Needs time = neutral badge, Start today = warning badge.
 * Never red: being behind on study hours isn't an error.
 */
export const PACE_STATUS_TONE: Record<PaceStatus, 'warning' | 'neutral' | 'text'> = {
  at_risk: 'warning',
  behind: 'neutral',
  on_track: 'text',
}

/** Lower number = shown first when sorting by risk. */
const PACE_STATUS_RANK: Record<PaceStatus, number> = { at_risk: 0, behind: 1, on_track: 2 }

/** Behind AND the next deadline is this many days away or fewer → "Start today". */
export const AT_RISK_WITHIN_DAYS = 3

/** Before this share of the week has passed, nobody is shown as behind (unless something is due very soon). */
export const PACE_GRACE_WEEK_FRACTION = 0.25

/** A shortfall smaller than this (hours) still counts as on track, so a few minutes don't flip the label. */
export const PACE_MIN_GAP_HOURS = 0.5

/**
 * How much of the student's current week has passed, from 0 to 1. The week starts at 00:00 on the
 * student's first day (Saturday, Sunday or Monday, D-069) in their own zone (D-068), never at UTC
 * midnight. With a Monday start: Monday 00:00 → 0, Thursday 12:00 → 0.5, Sunday 23:59 → ~1.
 * A week with a daylight-saving change is an hour shorter or longer; the fraction uses its real length.
 */
export function fractionOfWeekElapsed(now: Date): number {
  const start = startOfWeek(now)
  const length = addDays(start, 7).getTime() - start.getTime()
  return Math.max(0, Math.min(1, (now.getTime() - start.getTime()) / length))
}

/** Hours the student should have studied by `now` to finish the target evenly over the week. */
export function expectedHoursByNow(hoursTarget: number, now: Date): number {
  return hoursTarget * fractionOfWeekElapsed(now)
}

/**
 * The status rule for one course (D-032).
 * - On track:    studied at least the expected hours, or less than 0.5 h short.
 * - Needs time:  more than 0.5 h short of the expected hours.
 * - Start today: needs time AND the next deadline is within 3 days (inclusive; overdue counts).
 * Grace period: before 25% of the week has passed (the first day and most of the second) everyone is on track,
 * unless that course has something due today, tomorrow or overdue. So a student isn't told they're
 * behind on the first morning of their week.
 * `daysUntilDeadline` is null when the course has no open deadline (then never "Start today"),
 * negative when its next item is overdue. Pass `now` to apply the grace period.
 */
export function getPaceStatus(
  hoursDone: number,
  expectedHours: number,
  daysUntilDeadline: number | null,
  now?: Date,
): PaceStatus {
  if (expectedHours - hoursDone < PACE_MIN_GAP_HOURS) return 'on_track'
  const dueVerySoon = daysUntilDeadline !== null && daysUntilDeadline <= 1
  if (now && fractionOfWeekElapsed(now) < PACE_GRACE_WEEK_FRACTION && !dueVerySoon) return 'on_track'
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

/** Sort comparator: Start today → Needs time → On track, then highest risk score first. */
export function compareByRisk(
  a: { status: PaceStatus; riskScore: number },
  b: { status: PaceStatus; riskScore: number },
): number {
  return PACE_STATUS_RANK[a.status] - PACE_STATUS_RANK[b.status] || b.riskScore - a.riskScore
}
