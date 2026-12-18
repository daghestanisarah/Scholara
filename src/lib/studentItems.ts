/**
 * Rules for the student's assignments, projects and exams. Shared by the mock and the Supabase
 * services, so both refuse with the same words (the database checks the grade rules too, D-066).
 */
import type { GradeInput } from '@/types'
import { formatNumber, formatPercent } from './numbers'

/** The status of graded work follows its grade (D-066). */
export const GRADED_STATUS_FOLLOWS_GRADE = 'Clear the grade to change the status.'

/** Why a grade can't be saved, or null (also when there is none to save). */
export function gradeProblem(input: GradeInput | null | undefined): Error | null {
  if (!input) return null
  if (!(input.maxGrade > 0)) return new Error('“Out of” must be more than 0')
  if (!(input.grade >= 0 && input.grade <= input.maxGrade)) return new Error('A grade is from 0 to “Out of”')
  return null
}

/** A grade as shown everywhere: "17.5 / 20 (88%)". */
export function formatGrade(grade: number, maxGrade: number): string {
  return `${formatNumber(grade, 2)} / ${formatNumber(maxGrade, 2)} (${formatPercent(Math.round((grade * 100) / maxGrade))})`
}

/** An exam's coverage (D-044): the last week must not be before the first. */
export function coverageProblem(coverage: { fromWeek: number; toWeek?: number } | null): Error | null {
  if (coverage && (coverage.fromWeek < 1 || (coverage.toWeek !== undefined && coverage.toWeek < coverage.fromWeek))) {
    return new Error('The last week must not be before the first')
  }
  return null
}
