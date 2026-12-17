/**
 * Assignment form (add and edit): field values, validation and conversion to a service input.
 * Pure functions, so the rules are easy to read and test.
 */
import { startOfDay, toDateInputValue } from '@/lib/dates'
import type { AssignmentType, Complexity, ExamType, GradeInput, ID } from '@/types'
import { ASSIGNMENT_TYPE_LABEL, EXAM_TYPE_LABEL } from '@/lib/labels'
import type { AssessmentListItem } from '@/lib/assessments'
import type { AssessmentChanges, NewAssessmentInput } from './useAssignmentsData'

/**
 * Types a student can add. Assignment types (incl. an online quiz with a due date) become an
 * `Assignment`, "project" a `Project`, and "exam:…" (in-class quiz, midterm, final) an `Exam`.
 */
export type NewItemType = AssignmentType | 'project' | `exam:${ExamType}`

/** The record kind behind a type. It can't change once the item exists. */
export type ItemKind = 'assignment' | 'project' | 'exam'

export const ITEM_KIND_LABEL: Record<ItemKind, string> = { assignment: 'assignment', project: 'project', exam: 'exam' }

export function itemKind(type: NewItemType): ItemKind {
  if (type === 'project') return 'project'
  return type.startsWith('exam:') ? 'exam' : 'assignment'
}

export const NEW_ITEM_TYPE_GROUPS: { label: string; options: { value: NewItemType; label: string }[] }[] = [
  {
    label: 'Assignment',
    options: [
      ...(['homework', 'problem_set', 'lab', 'report'] as const).map((type) => ({ value: type, label: ASSIGNMENT_TYPE_LABEL[type] })),
      // Two kinds of quiz: one handed in by a date, one sat at a time and place
      { value: 'quiz', label: 'Online quiz' },
    ],
  },
  { label: 'Project', options: [{ value: 'project', label: 'Project' }] },
  {
    label: 'Exam',
    options: [
      { value: 'exam:quiz', label: 'In-class quiz' },
      { value: 'exam:midterm', label: EXAM_TYPE_LABEL.midterm },
      { value: 'exam:final', label: EXAM_TYPE_LABEL.final },
    ],
  },
]

/** Exam lengths offered, in minutes. */
export const EXAM_DURATIONS = [30, 45, 60, 90, 120, 150, 180]

export interface AssignmentFormValues {
  title: string
  courseId: ID | ''
  type: NewItemType | ''
  /** "YYYY-MM-DD": the due date, or the exam's date. */
  dueDate: string
  /** "HH:mm", exams only. */
  startTime: string
  /** Minutes as a string, exams only. */
  duration: string
  location: string
  /** One topic per line, exams only. */
  topics: string
  complexity: Complexity | ''
  /** Hours as typed, '' = not set (assignments and projects). */
  estimatedHours: string
  /** % of the course grade as typed, '' = not set. */
  weight: string
  /** The grade and what it is out of as typed, both '' = no grade (D-066). Only asked when editing. */
  grade: string
  maxGrade: string
  description: string
}

export const EMPTY_FORM: AssignmentFormValues = {
  title: '',
  courseId: '',
  type: '',
  dueDate: '',
  startTime: '',
  duration: '',
  location: '',
  topics: '',
  complexity: '',
  estimatedHours: '',
  weight: '',
  grade: '',
  maxGrade: '',
  description: '',
}

export type AssignmentFormErrors = Partial<Record<keyof AssignmentFormValues, string>>

export const TITLE_MAX_LENGTH = 120
export const DESCRIPTION_MAX_LENGTH = 1000
export const LOCATION_MAX_LENGTH = 120
const TOPIC_MAX_LENGTH = 120
const MAX_TOPICS = 20
export const ESTIMATE_MIN_HOURS = 0.5
export const ESTIMATE_MAX_HOURS = 100

/** Work added without a time is due at the end of that day (local time). */
const DUE_TIME = { hours: 23, minutes: 59 }

/** "2026-12-03" → that day at 23:59 (or at `time` "HH:mm") local time, or null if it isn't valid. */
function parseDueDate(value: string, time?: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [, year, month, day] = match.map(Number)
  let hours = DUE_TIME.hours
  let minutes = DUE_TIME.minutes
  if (time !== undefined) {
    const timeMatch = /^(\d{2}):(\d{2})$/.exec(time)
    if (!timeMatch) return null
    hours = Number(timeMatch[1])
    minutes = Number(timeMatch[2])
    if (hours > 23 || minutes > 59) return null
  }
  const date = new Date(year, month - 1, day, hours, minutes)
  // Rejects impossible dates such as 2026-02-31 (which JS would roll over to March)
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null
}

const pad = (value: number) => String(value).padStart(2, '0')

/** A time as "HH:mm" in local time (time inputs). */
export function toTimeInputValue(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** The non-empty, trimmed lines of the topics field. */
function parseTopics(value: string): string[] {
  return value
    .split('\n')
    .map((topic) => topic.trim())
    .filter(Boolean)
}

/** '' → undefined (not set); otherwise the number, or NaN if it isn't one. */
function parseOptionalNumber(value: string): number | undefined {
  const trimmed = value.trim().replace(',', '.')
  if (!trimmed) return undefined
  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

interface ValidateOptions {
  now: Date
  /** Editing: the saved date (and time) may stay as they are even if they have passed. */
  original?: Pick<AssignmentFormValues, 'dueDate' | 'startTime'>
}

/** Returns an error message per invalid field (empty object = valid). */
export function validateAssignmentForm(values: AssignmentFormValues, { now, original }: ValidateOptions): AssignmentFormErrors {
  const errors: AssignmentFormErrors = {}
  const kind = values.type ? itemKind(values.type) : null
  const isExam = kind === 'exam'
  const title = values.title.trim()

  if (!title) errors.title = 'Enter a title.'
  else if (title.length > TITLE_MAX_LENGTH) errors.title = `Keep the title under ${TITLE_MAX_LENGTH} characters.`

  if (!values.courseId) errors.courseId = 'Choose a course.'
  if (!values.type) errors.type = 'Choose a type.'

  // Date (and time for exams): a new or moved date can't be in the past
  const dateUnchanged =
    original !== undefined && values.dueDate === original.dueDate && (!isExam || values.startTime === original.startTime)
  if (isExam && !values.startTime) errors.startTime = 'Choose a start time.'
  if (!values.dueDate) errors.dueDate = isExam ? 'Choose the exam date.' : 'Choose a due date.'
  else if (!parseDueDate(values.dueDate)) errors.dueDate = 'Enter a valid date.'
  else if (isExam) {
    if (values.startTime) {
      const start = parseDueDate(values.dueDate, values.startTime)
      if (!start) errors.startTime = 'Enter a valid time.'
      else if (!dateUnchanged && start < now) {
        if (startOfDay(start) < startOfDay(now)) errors.dueDate = 'The exam date can’t be in the past.'
        else errors.startTime = 'This time has already passed today.'
      }
    }
  } else if (!dateUnchanged && startOfDay(parseDueDate(values.dueDate)!) < startOfDay(now)) {
    errors.dueDate = 'The due date can’t be in the past.'
  }

  if (isExam) {
    if (!values.duration) errors.duration = 'Choose how long the exam is.'
    if (values.location.trim().length > LOCATION_MAX_LENGTH) errors.location = `Keep the location under ${LOCATION_MAX_LENGTH} characters.`
    const topics = parseTopics(values.topics)
    if (topics.length > MAX_TOPICS) errors.topics = `List up to ${MAX_TOPICS} topics.`
    else if (topics.some((topic) => topic.length > TOPIC_MAX_LENGTH)) errors.topics = `Keep each topic under ${TOPIC_MAX_LENGTH} characters.`
  } else {
    if (!values.complexity) errors.complexity = 'Choose a complexity.'
    const hours = parseOptionalNumber(values.estimatedHours)
    if (hours !== undefined) {
      if (Number.isNaN(hours)) errors.estimatedHours = 'Enter a number of hours, e.g. 3 or 4.5.'
      else if (hours < ESTIMATE_MIN_HOURS || hours > ESTIMATE_MAX_HOURS)
        errors.estimatedHours = `Enter between ${ESTIMATE_MIN_HOURS} and ${ESTIMATE_MAX_HOURS} hours.`
      else if (!Number.isInteger(hours * 2)) errors.estimatedHours = 'Use whole or half hours, e.g. 2 or 2.5.'
    }
    if (values.description.trim().length > DESCRIPTION_MAX_LENGTH) {
      errors.description = `Keep the description under ${DESCRIPTION_MAX_LENGTH} characters.`
    }
  }

  const weight = parseOptionalNumber(values.weight)
  if (weight !== undefined && (Number.isNaN(weight) || weight > 100)) errors.weight = 'Enter a percentage from 0 to 100.'

  // Grade: both fields or neither (D-066)
  const grade = parseOptionalNumber(values.grade)
  const maxGrade = parseOptionalNumber(values.maxGrade)
  if (maxGrade !== undefined && !(maxGrade > 0)) errors.maxGrade = 'Enter a number above 0.'
  else if (grade !== undefined && maxGrade === undefined) errors.maxGrade = 'Enter what the grade is out of.'
  if (Number.isNaN(grade)) errors.grade = 'Enter a number, 0 or more, e.g. 17.5.'
  else if (grade === undefined && maxGrade !== undefined) errors.grade = 'Enter the grade, or clear “Out of” too.'
  else if (grade !== undefined && maxGrade !== undefined && grade > maxGrade) errors.grade = 'The grade can’t be more than “Out of”.'
  else if (isExam && grade !== undefined && !dateUnchanged) errors.grade = 'A moved exam isn’t over yet. Clear the grade, or keep the old date.'

  return errors
}

/** Converts valid form values into the input for the right service. Call only after validation passed. */
export function toAssessmentInput(values: AssignmentFormValues): NewAssessmentInput {
  if (!values.courseId || !values.type) throw new Error('toAssessmentInput called with invalid values')
  const weight = parseOptionalNumber(values.weight) || undefined
  const base = { courseId: values.courseId, title: values.title.trim() }

  if (itemKind(values.type) === 'exam') {
    const start = parseDueDate(values.dueDate, values.startTime)
    if (!start || !values.duration) throw new Error('toAssessmentInput called with invalid values')
    return {
      kind: 'exam',
      ...base,
      type: values.type.slice('exam:'.length) as ExamType,
      date: start.toISOString(),
      durationMinutes: Number(values.duration),
      location: values.location.trim(),
      topics: parseTopics(values.topics),
      weight,
    }
  }

  const due = parseDueDate(values.dueDate)
  if (!due || !values.complexity) throw new Error('toAssessmentInput called with invalid values')
  const fields = {
    ...base,
    description: values.description.trim(),
    dueDate: due.toISOString(),
    complexity: values.complexity,
    estimatedHours: parseOptionalNumber(values.estimatedHours) || undefined,
    weight,
  }
  return values.type === 'project' ? { kind: 'project', ...fields } : { kind: 'assignment', type: values.type as AssignmentType, ...fields }
}

/** Converts valid form values into the changes of an edit: the same fields, and the grade (null = none). */
export function toAssessmentChanges(values: AssignmentFormValues): AssessmentChanges {
  const grade = parseOptionalNumber(values.grade)
  const maxGrade = parseOptionalNumber(values.maxGrade)
  const entered: GradeInput | null = grade === undefined || maxGrade === undefined ? null : { grade, maxGrade }
  return { ...toAssessmentInput(values), grade: entered }
}

/** The form values for editing an existing item. */
export function valuesFromItem(item: AssessmentListItem): AssignmentFormValues {
  const { source } = item
  const number = (value: number) => (value > 0 ? String(value) : '')
  const { record } = source
  const base = {
    ...EMPTY_FORM,
    title: record.title,
    courseId: record.courseId,
    weight: number(record.weight),
    ...(record.grade !== undefined && { grade: String(record.grade), maxGrade: String(record.maxGrade) }),
  }

  if (source.kind === 'exam') {
    const start = new Date(source.record.date)
    return {
      ...base,
      type: `exam:${source.record.type}`,
      dueDate: toDateInputValue(start),
      startTime: toTimeInputValue(start),
      duration: String(source.record.durationMinutes),
      location: source.record.location,
      topics: source.record.topics.join('\n'),
    }
  }
  return {
    ...base,
    type: source.kind === 'project' ? 'project' : source.record.type,
    dueDate: toDateInputValue(new Date(source.record.dueDate)),
    complexity: source.record.complexity,
    estimatedHours: number(source.record.estimatedHours),
    description: source.record.description,
  }
}
