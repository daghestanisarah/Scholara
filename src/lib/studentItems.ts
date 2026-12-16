/**
 * D-030: which items the student may edit or delete. Shared by the mock and the Supabase services,
 * so both refuse with the same words (the database refuses the same changes in supabase mode).
 */
import type { ItemSource } from '@/types'

/** Why an item can't be edited or deleted by the student, or null when it can. */
export function studentItemProblem<T extends { source: ItemSource }>(
  item: T,
  what: string,
  isGraded: (item: T) => boolean,
): Error | null {
  if (item.source === 'moodle') return new Error(`This ${what.toLowerCase()} comes from Moodle, so it can’t be edited or deleted here.`)
  if (isGraded(item)) return new Error(`This ${what.toLowerCase()} has been graded, so it can’t be edited or deleted.`)
  return null
}

/** Graded work keeps its status (D-030). */
export const GRADED_WORK_LOCKED = 'Graded work cannot be changed'

/** An exam's coverage (D-044): the last week must not be before the first. */
export function coverageProblem(coverage: { fromWeek: number; toWeek?: number } | null): Error | null {
  if (coverage && (coverage.fromWeek < 1 || (coverage.toWeek !== undefined && coverage.toWeek < coverage.fromWeek))) {
    return new Error('The last week must not be before the first')
  }
  return null
}

/** Materials from Moodle keep their title, link and text; the estimate and study plan are the student's (D-030, D-041). */
export const MOODLE_MATERIAL_LOCKED = 'Materials from Moodle can’t be changed here'
