/**
 * Reads important dates from an academic calendar, without any library (D-038). Pure functions:
 * - `parseIcs`: a calendar file (.ics: VEVENT with SUMMARY, DTSTART, DTEND; all-day and timed);
 * - `extractFromText`: pasted text, line by line ("15 Dec 2026", "Dec 15", "5–9 January",
 *   "28 Dec – 3 Jan", "November", "Week 8");
 * - `categorize`: the event's category from keywords.
 * aiService uses them now; a real AI backend can replace them for PDFs, Word files and images.
 */
import { addDays, dateAt, dayParts, minutesOfDay } from '@/lib/dates'
import { getTimeZone, isKnownTimeZone, zonedTime } from '@/lib/timeZone'
import type { AcademicEventCategory, DatePrecision, ExtractedAcademicEvent } from '@/types'
import { monthBounds, parseDateOnly, teachingWeekBounds, teachingWeekOne, toDateOnly } from './academicCalendar'

export interface ParseContext {
  /** Years that aren't written ("Dec 15") are taken as the first occurrence from 3 months before this date. */
  referenceDate: Date
  /**
   * First day of teaching week 1, for "Week 8". Pasted text that has its own exact "Classes start"
   * (else "Semester starts") date uses the first day of that date's week instead (D-037).
   */
  weekOne?: Date | null
}

export interface ParseResult {
  events: ExtractedAcademicEvent[]
  warnings: string[]
}

export const MONTH_ONLY_WARNING = 'Only the month is given'
export const WEEK_ONLY_WARNING = 'Only the teaching week is given'

// ── Categories ────────────────────────────────────────────────────────

// Start/end words (D-038 fix): "Fall Semester 2026 begins", "Classes commence", "First day of the term", "Term closes"
const STARTS = '(?:begins?|start(?:s|ing)?|opens?|commences?)'
const ENDS = '(?:ends?|finish(?:es)?|closes?)'
const FIRST_DAY = '(?:first\\s+day\\s+of|start\\s+of|beginning\\s+of)(?:\\s+the)?'
const LAST_DAY = '(?:last\\s+day\\s+of|end\\s+of)(?:\\s+the)?'
const TEACHING = '(?:classes|lectures|teaching|instruction)'
const TERM = '(?:semester|term)'

/** Most specific first: "Last day to withdraw" is a withdrawal deadline, not the last day of classes. */
const CATEGORY_RULES: [RegExp, AcademicEventCategory][] = [
  [/withdraw/, 'withdrawal_deadline'],
  [/add\s*(?:\/|-|and|&)\s*drop|drop\s*(?:\/|-|and|&)\s*add/, 'add_drop'],
  [/mid-?\s?term/, 'midterm_period'],
  [/final\s+exam|finals\b|final\s+examination|final\s+assessment|examination\s+period|exam\s+period/, 'final_period'],
  [/\bexams?\b|\bexamination/, 'exam_day'],
  [/registration|enrol(?:l)?ment|\bregister\b/, 'registration'],
  [new RegExp(`${TEACHING}\\b(?:\\s+\\S+){0,3}?\\s+${STARTS}|${FIRST_DAY}\\s+${TEACHING}|${STARTS}\\s+${TEACHING}`), 'classes_start'],
  [new RegExp(`${TEACHING}\\b(?:\\s+\\S+){0,3}?\\s+${ENDS}|${LAST_DAY}\\s+${TEACHING}`), 'classes_end'],
  [/reading\s+week|\bbreak\b|recess|vacation|study\s+week/, 'break'],
  [/holiday|no\s+classes|day\s+off|christmas|new\s+year|national\s+day|independence|eid\b/, 'holiday'],
  [new RegExp(`${TERM}\\b(?:\\s+\\S+){0,3}?\\s+${STARTS}|${FIRST_DAY}\\s+${TERM}|orientation`), 'semester_start'],
  [new RegExp(`${TERM}\\b(?:\\s+\\S+){0,3}?\\s+${ENDS}|${LAST_DAY}\\s+${TERM}`), 'semester_end'],
]

export function categorize(text: string): AcademicEventCategory {
  const lower = text.toLowerCase()
  return CATEGORY_RULES.find(([pattern]) => pattern.test(lower))?.[1] ?? 'other'
}

// ── Dates in text ─────────────────────────────────────────────────────

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5,
  jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10,
  dec: 11, december: 11,
}
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const DAY = '(\\d{1,2})(?:st|nd|rd|th)?'
const YEAR = '(?:,?\\s+(\\d{4}))?'
const DASH = '\\s*(?:–|—|-|to|until|through)\\s*'

const monthIndex = (name: string) => MONTHS[name.toLowerCase()]

/** The first matching date in the year it most likely belongs to (from 3 months before the reference date). */
function inferYear(month: number, day: number, reference: Date): number {
  const earliest = addDays(reference, -92)
  const { year: referenceYear } = dayParts(reference)
  for (const year of [referenceYear - 1, referenceYear, referenceYear + 1]) {
    if (dateAt(year, month, day) >= earliest) return year
  }
  return referenceYear + 1
}

function makeDate(year: number | undefined, month: number, day: number, reference: Date): Date | null {
  const fullYear = year ?? inferYear(month, day, reference)
  const date = dateAt(fullYear, month, day)
  const parts = dayParts(date)
  return parts.monthIndex === month && parts.day === day ? date : null
}

interface DateMatch {
  precision: DatePrecision
  start: Date
  end?: Date
  /** The matched text, removed from the line to get the title. */
  text: string
  warning?: string
}

type Matcher = (line: string, context: ParseContext) => DateMatch | null

/** Ends before starts (e.g. "28 Dec – 3 Jan" without years) move to the next year. */
function orderedRange(start: Date, end: Date): Date {
  if (end >= start) return end
  const { year, monthIndex: month, day } = dayParts(end)
  return dateAt(year + 1, month, day)
}

const MATCHERS: Matcher[] = [
  // "28 Dec 2026 – 3 Jan 2027", "28 Dec – 3 Jan"
  (line, { referenceDate }) => {
    const m = new RegExp(`${DAY}\\s+${MONTH}${YEAR}${DASH}${DAY}\\s+${MONTH}${YEAR}`, 'i').exec(line)
    if (!m) return null
    const start = makeDate(m[3] ? +m[3] : m[6] ? +m[6] : undefined, monthIndex(m[2]), +m[1], referenceDate)
    const end = makeDate(m[6] ? +m[6] : undefined, monthIndex(m[5]), +m[4], start ?? referenceDate)
    return start && end ? { precision: 'range', start, end: orderedRange(start, end), text: m[0] } : null
  },
  // "Dec 28 – Jan 3, 2027"
  (line, { referenceDate }) => {
    const m = new RegExp(`${MONTH}\\s+${DAY}${DASH}${MONTH}\\s+${DAY}${YEAR}`, 'i').exec(line)
    if (!m) return null
    const start = makeDate(m[5] ? +m[5] : undefined, monthIndex(m[1]), +m[2], referenceDate)
    const end = makeDate(m[5] ? +m[5] : undefined, monthIndex(m[3]), +m[4], start ?? referenceDate)
    return start && end ? { precision: 'range', start, end: orderedRange(start, end), text: m[0] } : null
  },
  // "5–9 January 2027", "5-9 Jan"
  (line, { referenceDate }) => {
    const m = new RegExp(`${DAY}${DASH}${DAY}\\s+${MONTH}${YEAR}`, 'i').exec(line)
    if (!m) return null
    const month = monthIndex(m[3])
    const start = makeDate(m[4] ? +m[4] : undefined, month, +m[1], referenceDate)
    const end = start && makeDate(dayParts(start).year, month, +m[2], referenceDate)
    return start && end && end >= start ? { precision: 'range', start, end, text: m[0] } : null
  },
  // "January 5–9, 2027"
  (line, { referenceDate }) => {
    const m = new RegExp(`${MONTH}\\s+${DAY}${DASH}${DAY}${YEAR}`, 'i').exec(line)
    if (!m) return null
    const month = monthIndex(m[1])
    const start = makeDate(m[4] ? +m[4] : undefined, month, +m[2], referenceDate)
    const end = start && makeDate(dayParts(start).year, month, +m[3], referenceDate)
    return start && end && end >= start ? { precision: 'range', start, end, text: m[0] } : null
  },
  // ISO "2026-12-15"
  (line) => {
    const m = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(line)
    if (!m) return null
    const start = makeDate(+m[1], +m[2] - 1, +m[3], new Date())
    return start ? { precision: 'day', start, text: m[0] } : null
  },
  // "15/12/2026" or "15.12.2026" (day first, like the app's dates)
  (line) => {
    const m = /\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/.exec(line)
    if (!m) return null
    const start = makeDate(+m[3], +m[2] - 1, +m[1], new Date())
    return start ? { precision: 'day', start, text: m[0] } : null
  },
  // "15 Dec 2026", "Tuesday 15th December"
  (line, { referenceDate }) => {
    const m = new RegExp(`\\b${DAY}\\s+(?:of\\s+)?${MONTH}\\b${YEAR}`, 'i').exec(line)
    if (!m) return null
    const start = makeDate(m[3] ? +m[3] : undefined, monthIndex(m[2]), +m[1], referenceDate)
    return start ? { precision: 'day', start, text: m[0] } : null
  },
  // "Dec 15", "December 15th, 2026"
  (line, { referenceDate }) => {
    const m = new RegExp(`\\b${MONTH}\\s+${DAY}\\b${YEAR}`, 'i').exec(line)
    if (!m) return null
    const start = makeDate(m[3] ? +m[3] : undefined, monthIndex(m[1]), +m[2], referenceDate)
    return start ? { precision: 'day', start, text: m[0] } : null
  },
  // "Week 8" (teaching week)
  (line, { weekOne }) => {
    const m = /\bweek\s+(\d{1,2})\b/i.exec(line)
    if (!m || !weekOne || +m[1] < 1) return null
    const bounds = teachingWeekBounds(+m[1], weekOne)
    return { precision: 'week', start: parseDateOnly(bounds.start), end: parseDateOnly(bounds.end), text: m[0], warning: WEEK_ONLY_WARNING }
  },
  // "November", "November 2026" (only the month)
  (line, { referenceDate }) => {
    const m = new RegExp(`\\b${MONTH}\\b(?:\\s+(\\d{4}))?`, 'i').exec(line)
    if (!m) return null
    const month = monthIndex(m[1])
    const year = m[2] ? +m[2] : inferYear(month, 28, referenceDate)
    const bounds = monthBounds(year, month)
    return { precision: 'month', start: parseDateOnly(bounds.start), end: parseDateOnly(bounds.end), text: m[0], warning: MONTH_ONLY_WARNING }
  },
]

/** The line without its date and leftover separators: "Midterm exams: November" → "Midterm exams". */
function titleFrom(line: string, dateText: string): string {
  return line
    .replace(dateText, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/^[\s:–—\-,|•*]+|[\s:–—\-,|•*(]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** "Midterm exams" → "Midterm exams"; an empty title becomes the category's name. */
function finishTitle(title: string, category: AcademicEventCategory): string {
  if (title) return title.charAt(0).toUpperCase() + title.slice(1)
  return CATEGORY_FALLBACK_TITLE[category]
}

const CATEGORY_FALLBACK_TITLE: Record<AcademicEventCategory, string> = {
  semester_start: 'Semester starts',
  semester_end: 'Semester ends',
  classes_start: 'Classes start',
  classes_end: 'Classes end',
  holiday: 'Holiday',
  break: 'Break',
  registration: 'Registration',
  add_drop: 'Add/drop deadline',
  withdrawal_deadline: 'Withdrawal deadline',
  midterm_period: 'Midterm exams',
  final_period: 'Final exams',
  exam_day: 'Exam',
  other: 'Important date',
}

function toExtracted(match: DateMatch, title: string, originalText: string, confidence: ExtractedAcademicEvent['confidence']): ExtractedAcademicEvent {
  const category = categorize(`${title} ${originalText}`)
  const start = toDateOnly(match.start)
  const end = match.end ? toDateOnly(match.end) : undefined
  const precision: DatePrecision = match.precision === 'range' && end === start ? 'day' : match.precision
  return {
    title: finishTitle(title, category),
    category,
    start,
    ...(end && end !== start ? { end } : {}),
    precision,
    confidence,
    originalText,
    ...(match.warning ? { warning: match.warning } : {}),
  }
}

/** Pasted calendar text, one date per line. Lines without a date are skipped (and counted in a warning). */
export function extractFromText(text: string, context: ParseContext): ParseResult {
  const first = readLines(text, context)
  // The text's own classes-start date numbers the teaching weeks, like the review does (D-037)
  const anchors = first.events.filter((event) => event.precision === 'day')
  const ownWeekOne = teachingWeekOne(anchors)
  const result =
    ownWeekOne && ownWeekOne.getTime() !== context.weekOne?.getTime()
      ? readLines(text, { ...context, weekOne: ownWeekOne })
      : first
  const warnings: string[] = []
  if (result.events.length === 0) warnings.push('No dates were found in this text.')
  const skipped = result.skipped
  if (skipped > 0) warnings.push(`${skipped} ${skipped === 1 ? 'line had' : 'lines had'} no date and ${skipped === 1 ? 'was' : 'were'} skipped.`)
  return { events: result.events, warnings }
}

function readLines(text: string, context: ParseContext): { events: ExtractedAcademicEvent[]; skipped: number } {
  const events: ExtractedAcademicEvent[] = []
  let skipped = 0
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, ' ').trim()
    if (!line) continue
    const match = MATCHERS.reduce<DateMatch | null>((found, matcher) => found ?? matcher(line, context), null)
    if (!match) {
      skipped += 1
      continue
    }
    const confidence = match.precision === 'month' || match.precision === 'week' ? 'medium' : 'high'
    events.push(toExtracted(match, titleFrom(line, match.text), line, confidence))
  }
  return { events, skipped }
}

// ── .ics files ────────────────────────────────────────────────────────

interface IcsProperty {
  value: string
  params: Record<string, string>
}

/**
 * "20261228" or "20261228T090000Z" / "TZID=Europe/Berlin:20261228T090000" / floating "20261228T090000"
 * → a Date (and whether it had a time). A floating time is read in the student's zone.
 */
function parseIcsDate(property: IcsProperty): { date: Date; allDay: boolean } | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(property.value.trim())
  if (!m) return null
  const [, y, mo, d, h, mi, s, utc] = m
  if (h === undefined) return { date: dateAt(+y, +mo - 1, +d), allDay: true }
  const zone = property.params.TZID && isKnownTimeZone(property.params.TZID) ? property.params.TZID : getTimeZone()
  const date = utc ? new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +(s ?? 0))) : zonedTime(+y, +mo - 1, +d, +h, +mi, +(s ?? 0), 0, zone)
  return { date, allDay: false }
}

function unescapeIcs(value: string): string {
  return value.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()
}

/** A calendar file: each VEVENT becomes one date (all-day DTEND is exclusive; timed events keep their days). */
export function parseIcs(text: string): ParseResult {
  // Unfold continuation lines (a line starting with a space or tab continues the previous one)
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)
  const events: ExtractedAcademicEvent[] = []
  const warnings: string[] = []
  let current: Map<string, IcsProperty> | null = null
  let repeating = 0
  let unreadable = 0

  for (const line of lines) {
    if (/^BEGIN:VEVENT$/i.test(line.trim())) {
      current = new Map()
      continue
    }
    if (/^END:VEVENT$/i.test(line.trim())) {
      if (current) {
        const event = icsEvent(current)
        if (event) events.push(event)
        else unreadable += 1
        if (current.has('RRULE')) repeating += 1
      }
      current = null
      continue
    }
    if (!current) continue
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const [name, ...paramParts] = line.slice(0, colon).split(';')
    const params = Object.fromEntries(paramParts.map((part) => part.split('=') as [string, string]))
    current.set(name.toUpperCase(), { value: line.slice(colon + 1), params })
  }

  if (events.length === 0) warnings.push('No events were found in this calendar file.')
  if (repeating > 0) warnings.push(`${repeating} repeating ${repeating === 1 ? 'event was' : 'events were'} added once, on the first date.`)
  if (unreadable > 0) warnings.push(`${unreadable} ${unreadable === 1 ? 'event' : 'events'} without a readable date ${unreadable === 1 ? 'was' : 'were'} skipped.`)
  return { events, warnings }
}

function icsEvent(properties: Map<string, IcsProperty>): ExtractedAcademicEvent | null {
  const summary = unescapeIcs(properties.get('SUMMARY')?.value ?? '')
  const startProperty = properties.get('DTSTART')
  const start = startProperty && parseIcsDate(startProperty)
  if (!start) return null
  const endProperty = properties.get('DTEND')
  const endParsed = endProperty && parseIcsDate(endProperty)
  let end = start.date
  if (endParsed) {
    // All-day DTEND is the day AFTER the last day; a timed event ending at 00:00 also ends the day before
    const exclusive = endParsed.allDay || minutesOfDay(endParsed.date) === 0
    end = exclusive ? addDays(endParsed.date, -1) : endParsed.date
    if (end < start.date) end = start.date
  }
  const startDay = toDateOnly(start.date)
  const endDay = toDateOnly(end)
  const description = unescapeIcs(properties.get('DESCRIPTION')?.value ?? '')
  const category = categorize(`${summary} ${description}`)
  const raw = [startProperty.value, endProperty?.value].filter(Boolean).join(' – ')
  return {
    title: finishTitle(summary, category),
    category,
    start: startDay,
    ...(endDay !== startDay ? { end: endDay } : {}),
    precision: endDay !== startDay ? 'range' : 'day',
    confidence: summary ? 'high' : 'medium',
    originalText: `${summary || '(no title)'} · ${raw}`,
  }
}
