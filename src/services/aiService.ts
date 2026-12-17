/**
 * AI features that read documents: the academic calendar extraction (D-038) and the study
 * estimate of a course material (D-041, D-042, below).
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
import { parseIcs, extractFromText } from '@/lib/calendarParsing'
import { CALENDAR_HEADER_BYTES, calendarFileKind, checkCalendarFile, hasCalendarSignature } from '@/lib/calendarFiles'
import { countPdfPages, countPptxSlides, readDocxPages, unitsFromFileSize } from '@/lib/documentLength'
import { startOfWeek } from '@/lib/dates'
import { fileExtension } from '@/lib/materialFiles'
import { WORDS_PER_PAGE, chaptersFromTitle, estimateMaterial, type MaterialLength } from '@/lib/materialEstimate'
import { buildSampleCalendar } from '@/lib/sampleCalendar'
import type { CourseMaterial, ExtractedAcademicEvent, FileMaterial, MaterialAnalysis } from '@/types'
import { getExams } from './examService'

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

  // Without the exams (e.g. offline) the sample still works: it uses typical weeks
  const [exams] = await Promise.all([getExams().catch(() => []), wait(DEMO_DELAY_MS, signal)])
  const weekOne = teachingWeekStart ?? startOfWeek(referenceDate)
  return { events: buildSampleCalendar({ now: referenceDate, weekOne, exams }), warnings: [], demo: true }
}

// ── Study estimate of a course material (D-041, D-042) ────────────────
//
// Backend contract (not built yet):
// POST /ai/material-analyze   multipart/form-data: `file` (or `materialId` for a Moodle file the
//                             server already has, or `text` for a note), `type`, `title`, `courseCode`
// → 200 MaterialAnalysis (without `demo`)
// The server: 1. extracts the content (PDF text, slide XML, Word paragraphs; OCR for scans);
// 2. counts pages or slides, chapters and headings itself (deterministic);
// 3. asks an LLM, with a JSON schema, only for `difficulty` (1–10, for an average student at the
//    course's level), `topics`, `reasons` and `confidence`; 4. validates the JSON; 5. computes the
//    minutes with the same table as lib/materialEstimate (the LLM rates difficulty, it never invents
//    hours, so every estimate can be explained). The API key stays on the server.
//
// Today (demo, `demo: true`): the length is read for real where the browser can (PDF pages,
// PowerPoint slides, Word's saved page count, a note's words), else guessed from the file size;
// difficulty comes from the type, the course level and topic words in the title.

export interface AnalyzeMaterialOptions {
  /** Cancels the estimate (rejects with an AbortError). */
  signal?: AbortSignal
  /** For the course level ("CS301" → 300). */
  courseCode?: string
}

/** How long the demo "analyses" a material. */
const ANALYZE_DELAY_MS = 900

async function fileLength(material: FileMaterial, file: File | null): Promise<MaterialLength> {
  const unit = material.fileType === 'pptx' ? 'slides' : 'pages'
  const guess: MaterialLength = { unit, count: unitsFromFileSize(material.fileSizeKb, material.fileType), source: 'file_size' }
  if (!file) return knownLength(material) ?? guess
  let bytes: Uint8Array
  try {
    bytes = new Uint8Array(await file.arrayBuffer())
  } catch {
    return guess
  }
  const extension = fileExtension(file.name)
  if (material.fileType === 'pdf') {
    const pages = await countPdfPages(bytes)
    return pages ? { unit, count: pages, source: 'counted' } : guess
  }
  if (extension === 'pptx') {
    const slides = countPptxSlides(bytes)
    return slides ? { unit, count: slides, source: 'counted' } : guess
  }
  if (extension === 'docx') {
    const pages = await readDocxPages(bytes)
    return pages ? { unit, count: pages, source: 'document_info' } : guess
  }
  return guess // legacy .ppt / .doc
}

/**
 * Without the file (a Moodle file in the demo, or after a reload), the length found by an earlier
 * estimate is kept, unless that one was only a file-size guess.
 */
function knownLength(material: CourseMaterial): MaterialLength | null {
  const { analysis } = material
  if (!analysis || analysis.confidence === 'low') return null
  if (analysis.slides !== undefined) return { unit: 'slides', count: analysis.slides, source: 'metadata' }
  if (analysis.pages !== undefined) return { unit: 'pages', count: analysis.pages, source: 'metadata' }
  return null
}

function noteLength(body: string): MaterialLength {
  const words = body.split(/\s+/).filter(Boolean).length
  return { unit: 'pages', count: Math.max(1, Math.round(words / WORDS_PER_PAGE)), source: 'words', words }
}

/**
 * Estimates how long and how hard a material is to study (D-041). `file` is the uploaded file when
 * this browser tab still has it; without it, a file's length is guessed from its size.
 */
export async function analyzeMaterial(
  material: CourseMaterial,
  file: File | null,
  options: AnalyzeMaterialOptions = {},
): Promise<MaterialAnalysis> {
  const { signal, courseCode } = options
  const length =
    material.kind === 'file' ? await fileLength(material, file) : material.kind === 'note' ? noteLength(material.body) : null
  await wait(ANALYZE_DELAY_MS, signal)
  // Structure found earlier (Moodle metadata) stays when the length does
  const previous = length?.source === 'metadata' ? material.analysis : undefined
  return estimateMaterial(
    {
      type: material.type,
      title: material.title,
      courseCode,
      length,
      chapters: previous?.chapters ?? chaptersFromTitle(material.title),
      sections: previous?.sections,
      topics: previous?.topics,
    },
    new Date().toISOString(),
  )
}
