import type { ExtractionConfidence } from '@/types'
import type { EventFormValues } from './calendarForm'

export interface ReviewRow {
  /** Stable key (rows are never re-sorted while the student edits). */
  key: string
  keep: boolean
  values: EventFormValues
  /** Set for dates the extraction found; absent for dates the student added here. */
  confidence?: ExtractionConfidence
  originalText?: string
  warning?: string
  /** "December 2026" when it was found, or "Dates you added". */
  group: string
}

export const ADDED_GROUP = 'Dates you added'

/** A found date the student should double-check: only a week or month, or the extraction wasn't sure. */
export function needsCheck(row: ReviewRow): boolean {
  return Boolean(row.warning) || (row.confidence !== undefined && row.confidence !== 'high')
}
