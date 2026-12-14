/** The "Edit estimate" form in a material's details (D-041): values, validation, what to save. */
import type { EffectiveEstimate } from '@/lib/materialEstimate'
import type { EstimateOverrideInput } from '@/services/courseMaterialService'
import type { Complexity, MaterialAnalysis } from '@/types'

export const MIN_ESTIMATE_HOURS = 0.25
export const MAX_ESTIMATE_HOURS = 40
export const MAX_CHAPTERS = 99

export interface EstimateFormValues {
  complexity: Complexity
  /** Hours as typed ("2.5"). */
  hours: string
  /** Whole number, or empty = not known. */
  chapters: string
}

export type EstimateFormErrors = Partial<Record<'hours' | 'chapters', string>>

/** The form starts from the values in use (the student's edit, else the estimate). */
export function estimateFormValues(estimate: EffectiveEstimate): EstimateFormValues {
  return {
    complexity: estimate.complexity,
    hours: String(Math.round((estimate.estimatedMinutes / 60) * 100) / 100),
    chapters: estimate.chapters === undefined ? '' : String(estimate.chapters),
  }
}

export function validateEstimateForm(values: EstimateFormValues): EstimateFormErrors {
  const errors: EstimateFormErrors = {}
  const hours = Number(values.hours.replace(',', '.'))
  if (!values.hours.trim()) errors.hours = 'Enter the study time in hours.'
  else if (!Number.isFinite(hours) || hours < MIN_ESTIMATE_HOURS || hours > MAX_ESTIMATE_HOURS)
    errors.hours = `Enter between ${MIN_ESTIMATE_HOURS} and ${MAX_ESTIMATE_HOURS} hours.`
  if (values.chapters.trim()) {
    const chapters = Number(values.chapters)
    if (!Number.isInteger(chapters) || chapters < 0 || chapters > MAX_CHAPTERS)
      errors.chapters = `Enter a whole number from 0 to ${MAX_CHAPTERS}, or leave it empty.`
  }
  return errors
}

/**
 * What to store: only the values that differ from the estimate, so "Edited" means a real change.
 * Hours are kept in 15-minute steps. Returns null when nothing differs (= no edit).
 */
export function overrideFromForm(values: EstimateFormValues, analysis: MaterialAnalysis): EstimateOverrideInput | null {
  const minutes = Math.max(15, Math.round((Number(values.hours.replace(',', '.')) * 60) / 15) * 15)
  const chapters = values.chapters.trim() ? Number(values.chapters) : undefined
  const override: EstimateOverrideInput = {}
  if (values.complexity !== analysis.complexity) override.complexity = values.complexity
  if (minutes !== analysis.estimatedMinutes) override.estimatedMinutes = minutes
  if (chapters !== undefined && chapters !== analysis.chapters) override.chapters = chapters
  return Object.keys(override).length > 0 ? override : null
}
