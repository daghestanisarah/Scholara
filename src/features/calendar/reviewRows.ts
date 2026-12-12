import { eventDateText, isVague } from '@/lib/academicCalendar'
import type { ExtractionConfidence } from '@/types'
import { eventFromForm, validateEventForm, type EventFormValues } from './calendarForm'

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
  /** The fields are open (Edit). Rows that need a check start open. */
  expanded: boolean
}

export const ADDED_GROUP = 'Dates you added'

/** A found date the student should double-check: only a week or month, or the extraction wasn't sure. */
export function needsCheck(row: Pick<ReviewRow, 'warning' | 'confidence' | 'values'>): boolean {
  return (
    Boolean(row.warning) ||
    (row.confidence !== undefined && row.confidence !== 'high') ||
    isVague({ precision: row.values.precision })
  )
}

export function rowHasErrors(row: ReviewRow): boolean {
  return Object.keys(validateEventForm(row.values)).length > 0
}

/** The collapsed row's date: "Mon 28 Sep 2026", "28 Dec – 3 Jan 2027", "November (dates TBA)"; null while the dates are incomplete. */
export function rowDateText(row: ReviewRow, weekOne: Date): string | null {
  const errors = validateEventForm({ ...row.values, title: row.values.title || 'x' })
  if (Object.keys(errors).length > 0) return null
  return eventDateText(eventFromForm(row.values, weekOne), weekOne, { year: true })
}
