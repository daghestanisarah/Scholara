/** Course helpers shared across pages (D-035). */
import { pluralize } from '@/lib/academics'
import { searchText } from '@/lib/search'
import type { Course, CourseColor, ID } from '@/types'

export type CourseLookup = Map<ID, Course>

export function buildCourseLookup(courses: Course[]): CourseLookup {
  return new Map(courses.map((course) => [course.id, course]))
}

/** What a course search looks through (also the top-bar search, D-029): code, title, instructor. */
export function courseSearchText(course: Course): string {
  return searchText([course.code, course.title, course.instructor])
}

// ── Course management (part 3, D-055, D-059) ─────────────────────────────

/** A course synced from Moodle: only its colour and class times can be changed here (D-030). */
export function isMoodleCourse(course: Pick<Course, 'moodleCourseId'>): boolean {
  return Boolean(course.moodleCourseId)
}

/** What a student types in for a course (Add course / Edit course). */
export type CourseInput = Omit<Course, 'id' | 'moodleCourseId'>

export const COURSE_LIMITS = { code: 20, title: 200, instructor: 100, description: 2000, minCredits: 0, maxCredits: 12 } as const

/** The colours a course can have, in the order the form offers them (names are for screen readers). */
export const COURSE_COLORS: { value: CourseColor; label: string }[] = [
  { value: 'indigo', label: 'Lavender' },
  { value: 'emerald', label: 'Sage' },
  { value: 'amber', label: 'Sand' },
  { value: 'sky', label: 'Blue' },
  { value: 'rose', label: 'Rose' },
]

/** The first colour no course uses yet (the default for a new course), else the least used. */
export function nextCourseColor(courses: Pick<Course, 'color'>[]): CourseColor {
  const uses = new Map(COURSE_COLORS.map(({ value }) => [value, 0]))
  for (const course of courses) uses.set(course.color, (uses.get(course.color) ?? 0) + 1)
  return [...uses.entries()].reduce((best, entry) => (entry[1] < best[1] ? entry : best))[0]
}

/**
 * Why a course can't be saved, or null. Checked by both services (the form shows the same rules
 * field by field, `features/courses/courseForm.ts`).
 */
export function courseInputProblem(input: CourseInput): Error | null {
  const code = input.code.trim()
  const title = input.title.trim()
  if (!code || code.length > COURSE_LIMITS.code) return new Error(`A course code has 1–${COURSE_LIMITS.code} characters`)
  if (!title || title.length > COURSE_LIMITS.title) return new Error(`A course title has 1–${COURSE_LIMITS.title} characters`)
  if (!Number.isInteger(input.credits) || input.credits < COURSE_LIMITS.minCredits || input.credits > COURSE_LIMITS.maxCredits) {
    return new Error(`Credits are a whole number from ${COURSE_LIMITS.minCredits} to ${COURSE_LIMITS.maxCredits}`)
  }
  if (!COURSE_COLORS.some(({ value }) => value === input.color)) return new Error('Choose one of the course colours')
  if (input.meetings.some((meeting) => !/^\d{2}:\d{2}$/.test(meeting.startTime) || meeting.endTime <= meeting.startTime)) {
    return new Error('Each class must end after it starts')
  }
  return null
}

/** Trimmed copy of a course input (what gets saved). */
export function cleanCourseInput(input: CourseInput): CourseInput {
  return {
    code: input.code.trim(),
    title: input.title.trim(),
    description: input.description.trim(),
    instructor: input.instructor.trim(),
    credits: input.credits,
    color: input.color,
    meetings: input.meetings.map((meeting) => ({ ...meeting, location: meeting.location.trim() })),
  }
}

/** True when a Moodle course's input changes more than its colour and class times (refused, D-030). */
export function changesMoodleDetails(course: Course, input: CourseInput): boolean {
  const clean = cleanCourseInput(input)
  return (
    clean.code !== course.code ||
    clean.title !== course.title ||
    clean.description !== course.description ||
    clean.instructor !== course.instructor ||
    clean.credits !== course.credits
  )
}

export const MOODLE_COURSE_LOCKED = 'This course comes from Moodle: only its colour and class times can be changed here.'
export const MOODLE_COURSE_UNDELETABLE = 'This course comes from Moodle, so it can’t be deleted here.'

/** What deleting a course takes with it (D-055), for the confirmation. */
export interface CourseDeletionImpact {
  assignments: number
  projects: number
  exams: number
  materials: number
  studyTasks: number
  studySessions: number
  /** Course-specific dates in the semester calendar. */
  calendarDates: number
  notifications: number
  /** AI Assistant conversations that only lose this course as their context (they stay). */
  conversations: number
}

/** What deleting a course removes, one line per kind that has any, e.g. ["3 assignments", "1 exam"]. */
export function courseDeletionLines(impact: CourseDeletionImpact): string[] {
  const lines: [number, string, string?][] = [
    [impact.assignments, 'assignment'],
    [impact.projects, 'project'],
    [impact.exams, 'exam'],
    [impact.materials, 'study material'],
    [impact.studyTasks, 'study task'],
    [impact.studySessions, 'study session'],
    [impact.calendarDates, 'calendar date'],
    [impact.notifications, 'notification'],
  ]
  return lines.filter(([count]) => count > 0).map(([count, singular, plural]) => pluralize(count, singular, plural))
}
