/**
 * Derived academic values shared by pages (Overview, Assignments, Courses…).
 * These are computed from the data, never stored (see DECISIONS D-009).
 */
import type { Complexity, ISODateString, TaskStatus } from '@/types'

/** An assignment/project is open while it is not yet submitted or graded. */
export function isOpenTask(status: TaskStatus): boolean {
  return status === 'not_started' || status === 'in_progress'
}

/** Overdue = still open and the due date has passed. */
export function isOverdue(task: { status: TaskStatus; dueDate: ISODateString }, now: Date): boolean {
  return isOpenTask(task.status) && new Date(task.dueDate).getTime() < now.getTime()
}

export const COMPLEXITY_LABEL: Record<Complexity, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}

/** Percentage 0–100, rounded, capped at 100. Returns 0 when the goal is 0. */
export function toPercent(value: number, goal: number): number {
  if (goal <= 0) return 0
  return Math.min(100, Math.round((value / goal) * 100))
}

/** Keeps a percentage between 0 and 100 (bar widths, marker positions). */
export function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, value))
}

/** 4 → "4", 4.5 → "4.5", 1.25 → "1.3" (hours, at most one decimal) */
export function formatHours(hours: number): string {
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(1)
}

/**
 * Colour of a due-date countdown, per the colour budget (D-032): red only when overdue, amber only
 * when due today or tomorrow, otherwise no status colour. `daysRemaining` < 0 = overdue.
 */
export type CountdownTone = 'danger' | 'warning' | 'none'

export function countdownTone(daysRemaining: number, overdue = daysRemaining < 0): CountdownTone {
  if (overdue) return 'danger'
  if (daysRemaining <= 1) return 'warning'
  return 'none'
}

/** Text class for a countdown, e.g. "Overdue by 1 day" / "Due tomorrow" / "In 5 days". */
export const COUNTDOWN_TEXT_CLASS: Record<CountdownTone, string> = {
  danger: 'text-danger',
  warning: 'text-warning',
  none: 'text-ink',
}

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

/** 2 → "Two", 12 → "12": spelled out from zero to ten, for sentences that start with the number. */
export function spellCount(count: number): string {
  return NUMBER_WORDS[count] ?? String(count)
}

/** "1 session", "3 sessions" */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}

/**
 * Confirm-dialog line for deleting something that study sessions link to (D-030):
 * "2 study sessions will stay in your planner without the link."
 */
export function linkedSessionsText(count: number): string {
  return `${pluralize(count, 'study session')} will stay in your planner without the link.`
}

/** Label for assignments, projects and exams the student added (D-030), shown as a neutral badge. */
export const ADDED_BY_YOU_LABEL = 'Added by you'
