/**
 * Add Assignment form: field values, validation and conversion to a service input.
 * Pure functions, so the rules are easy to read and test.
 */
import { ASSIGNMENT_TYPE_LABEL } from '@/features/overview/overviewSelectors'
import { startOfDay } from '@/lib/dates'
import type { AssignmentType, Complexity, ID } from '@/types'
import type { NewAssessmentInput } from './useAssignmentsData'

/**
 * Types a student can add. Assignment types (incl. quiz) become an `Assignment`,
 * "project" becomes a `Project`. Exams aren't offered: they come from the course
 * timetable and need details the form doesn't ask for (location, duration).
 */
export type NewItemType = AssignmentType | 'project'

export const NEW_ITEM_TYPE_GROUPS: { label: string; options: { value: NewItemType; label: string }[] }[] = [
  {
    label: 'Assignment',
    options: (['homework', 'problem_set', 'lab', 'report'] as const).map((type) => ({
      value: type,
      label: ASSIGNMENT_TYPE_LABEL[type],
    })),
  },
  { label: 'Other', options: [{ value: 'quiz', label: 'Quiz' }, { value: 'project', label: 'Project' }] },
]

export interface AssignmentFormValues {
  title: string
  courseId: ID | ''
  type: NewItemType | ''
  /** "YYYY-MM-DD" from the date input. */
  dueDate: string
  complexity: Complexity | ''
  description: string
}

export const EMPTY_FORM: AssignmentFormValues = {
  title: '',
  courseId: '',
  type: '',
  dueDate: '',
  complexity: '',
  description: '',
}

export type AssignmentFormErrors = Partial<Record<keyof AssignmentFormValues, string>>

export const TITLE_MAX_LENGTH = 120
export const DESCRIPTION_MAX_LENGTH = 1000

/** Work added without a time is due at the end of that day (local time). */
const DUE_TIME = { hours: 23, minutes: 59 }

/** "2026-12-03" → that day at 23:59 local time, or null if it isn't a valid date. */
export function parseDueDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [, year, month, day] = match.map(Number)
  const date = new Date(year, month - 1, day, DUE_TIME.hours, DUE_TIME.minutes)
  // Rejects impossible dates such as 2026-02-31 (which JS would roll over to March)
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null
}

/** Today as "YYYY-MM-DD" in local time (the date input's `min`). */
export function toDateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Returns an error message per invalid field (empty object = valid). */
export function validateAssignmentForm(values: AssignmentFormValues, now: Date): AssignmentFormErrors {
  const errors: AssignmentFormErrors = {}
  const title = values.title.trim()

  if (!title) errors.title = 'Enter a title.'
  else if (title.length > TITLE_MAX_LENGTH) errors.title = `Keep the title under ${TITLE_MAX_LENGTH} characters.`

  if (!values.courseId) errors.courseId = 'Choose a course.'
  if (!values.type) errors.type = 'Choose a type.'

  if (!values.dueDate) errors.dueDate = 'Choose a due date.'
  else {
    const due = parseDueDate(values.dueDate)
    if (!due) errors.dueDate = 'Enter a valid date.'
    else if (startOfDay(due) < startOfDay(now)) errors.dueDate = 'The due date can’t be in the past.'
  }

  if (!values.complexity) errors.complexity = 'Choose a complexity.'

  if (values.description.trim().length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `Keep the description under ${DESCRIPTION_MAX_LENGTH} characters.`
  }
  return errors
}

/** Converts valid form values into the input for the right service. Call only after validation passed. */
export function toNewAssessmentInput(values: AssignmentFormValues): NewAssessmentInput {
  const due = parseDueDate(values.dueDate)
  if (!values.courseId || !values.type || !values.complexity || !due) {
    throw new Error('toNewAssessmentInput called with invalid values')
  }
  const fields = {
    courseId: values.courseId,
    title: values.title.trim(),
    description: values.description.trim(),
    dueDate: due.toISOString(),
    complexity: values.complexity,
  }
  return values.type === 'project' ? { kind: 'project', ...fields } : { kind: 'assignment', type: values.type, ...fields }
}
