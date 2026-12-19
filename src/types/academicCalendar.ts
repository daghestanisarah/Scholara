import type { ID, ISODateString } from './common'

/**
 * The semester's academic calendar (D-037): important dates and periods the student uploaded
 * (AI-extracted, then checked) or added themselves. Phase 3's study-plan generator plans around it.
 */

/** "YYYY-MM-DD": a calendar day (no time, no time zone), e.g. "2026-11-02". */
export type DateOnlyString = string

export type AcademicEventCategory =
  | 'semester_start'
  | 'semester_end'
  | 'classes_start'
  | 'classes_end'
  | 'holiday'
  | 'break'
  | 'registration'
  | 'add_drop'
  | 'withdrawal_deadline'
  | 'midterm_period'
  | 'final_period'
  | 'exam_day'
  | 'other'

/**
 * How exact the dates are:
 * - `day`: one exact day ("15 Dec 2026");
 * - `range`: exact first and last day ("5–9 January");
 * - `week`: a teaching week ("Week 8"), seven days from the student's week start (D-069);
 * - `month`: only the month is known ("Midterms: November") → start = the 1st, end = the last day.
 * `week` and `month` are **vague**: the real dates are still to be announced.
 */
export type DatePrecision = 'day' | 'week' | 'month' | 'range'

/** Where an event came from: the uploaded calendar (AI-extracted, checked by the student) or added by hand. */
export type AcademicEventSource = 'calendar_upload' | 'student'

/** How sure the extraction is about an AI-extracted event. */
export type ExtractionConfidence = 'high' | 'medium' | 'low'

export interface AcademicEvent {
  id: ID
  title: string
  category: AcademicEventCategory
  /**
   * First day. For vague periods this is the **earliest possible date**: anything that must be
   * ready before the period (e.g. exam preparation) is planned to finish before `start` (D-037).
   */
  start: DateOnlyString
  /** Last day, inclusive. Absent = a single day. */
  end?: DateOnlyString
  precision: DatePrecision
  /** Set for a course-specific date (e.g. "CS340 project demo week"). */
  courseId?: ID
  note?: string
  source: AcademicEventSource
  /** Only for AI-extracted events. */
  confidence?: ExtractionConfidence
  /** The line of the uploaded calendar it came from, so the student can check it. */
  originalText?: string
}

export interface AcademicCalendar {
  /** e.g. "Fall 2026". */
  semester: string
  /** When the calendar was uploaded (absent if every date was added by hand). */
  uploadedAt?: ISODateString
  fileName?: string
  /** The imported file is stored (supabase mode, D-071): Settings offers to download it. */
  hasFile?: boolean
  /** The last change by hand (a date added, changed or deleted, or the dates form saved); absent after an import (D-070). */
  editedAt?: ISODateString
  events: AcademicEvent[]
}

/**
 * One date the calendar extraction found (aiService), before the student checks it.
 * `warning` explains why it needs a quick check (e.g. "Only the month is given").
 */
export interface ExtractedAcademicEvent extends Omit<AcademicEvent, 'id' | 'source' | 'confidence' | 'originalText'> {
  confidence: ExtractionConfidence
  originalText: string
  warning?: string
}
