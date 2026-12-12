/**
 * AI features that read documents (D-038). Today: the academic calendar extraction.
 *
 * ── Backend contract (not built yet; frontend only for now) ─────────────
 * POST /ai/calendar-extract   multipart/form-data: `file` OR `text`, `referenceDate` (YYYY-MM-DD),
 *                             optional `teachingWeekStart` (YYYY-MM-DD, Monday of week 1)
 * → 200 { events: ExtractedAcademicEvent[], warnings: string[] }
 * The server: 1. reads the file (text from PDF/Word; OCR for photos and scanned PDFs; .ics parsed
 * directly); 2. asks an LLM to return dates as JSON matching a schema (title, category, start,
 * end, precision, confidence, originalText, warning), never inventing exact dates when only a
 * month or week is given; 3. validates the JSON before replying. The API key stays on the server,
 * never in the browser. Nothing is saved until the student checks the dates and saves them.
 *
 * ── Today (mock) ──────────────────────────────────────────────────────
 * - .ics files and pasted text are really parsed in the browser (lib/calendarParsing);
 * - PDF, Word and photos return a SAMPLE calendar after a short delay, marked `demo: true`,
 *   so the review screen can say so. The file's content is not read.
 */
import { sampleCalendarEvents } from '@/data/mock/academicCalendar'
import { parseIcs, extractFromText } from '@/lib/calendarParsing'
import { CALENDAR_HEADER_BYTES, calendarFileKind, checkCalendarFile, hasCalendarSignature } from '@/lib/calendarFiles'
import type { ExtractedAcademicEvent } from '@/types'

export type CalendarExtractInput = { kind: 'file'; file: File } | { kind: 'text'; text: string }

export interface CalendarExtractOptions {
  /** Cancels the extraction (rejects with an AbortError). */
  signal?: AbortSignal
  /** For dates without a year. */
  referenceDate: Date
  /** Monday of teaching week 1, for "Week 8". */
  teachingWeekStart?: Date | null
}

export interface CalendarExtractResult {
  events: ExtractedAcademicEvent[]
  warnings: string[]
  /** True when the dates come from the sample calendar, not the student's file. */
  demo: boolean
}

/** How long the demo "reads" a PDF, Word file or photo. */
const DEMO_DELAY_MS = 1200
/** Real parsing is instant; a short delay keeps the loading step from flashing. */
const PARSE_DELAY_MS = 400

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Cancelled', 'AbortError'))
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new DOMException('Cancelled', 'AbortError'))
      },
      { once: true },
    )
  })
}

const KIND_NAME = { ics: 'calendar', pdf: 'PDF', word: 'Word', image: 'image' } as const

/** Finds the important dates in an uploaded calendar or pasted text. Rejects with a message for the student. */
export async function extractAcademicCalendar(
  input: CalendarExtractInput,
  options: CalendarExtractOptions,
): Promise<CalendarExtractResult> {
  const { signal, referenceDate, teachingWeekStart } = options
  const context = { referenceDate, weekOne: teachingWeekStart ?? null }

  if (input.kind === 'text') {
    if (!input.text.trim()) throw new Error('Paste the text of your academic calendar first.')
    await wait(PARSE_DELAY_MS, signal)
    return { ...extractFromText(input.text, context), demo: false }
  }

  const { file } = input
  const problem = checkCalendarFile(file)
  const kind = calendarFileKind(file.name)
  if (problem || !kind) throw new Error(problem ?? 'This file type can’t be read.')

  let header: Uint8Array
  try {
    header = new Uint8Array(await file.slice(0, CALENDAR_HEADER_BYTES).arrayBuffer())
  } catch {
    throw new Error('The file couldn’t be read. It may have been moved or deleted. Choose it again.')
  }
  if (!hasCalendarSignature(header, file.name)) {
    throw new Error(`“${file.name}” doesn’t look like a real ${KIND_NAME[kind]} file. It may be damaged or renamed.`)
  }

  if (kind === 'ics') {
    const text = await file.text()
    await wait(PARSE_DELAY_MS, signal)
    return { ...parseIcs(text), demo: false }
  }

  await wait(DEMO_DELAY_MS, signal)
  return { events: sampleCalendarEvents(referenceDate), warnings: [], demo: true }
}
