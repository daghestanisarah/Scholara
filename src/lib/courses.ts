/** Course helpers shared across pages (D-035). */
import { pluralize } from '@/lib/academics'
import { searchText } from '@/lib/search'
import { formatNumber } from '@/lib/numbers'
import type { Course, CourseColor, CreditSystem, ID, StudyProgress } from '@/types'

export type CourseLookup = Map<ID, Course>

export function buildCourseLookup(courses: Course[]): CourseLookup {
  return new Map(courses.map((course) => [course.id, course]))
}

/** What a course search looks through (also the top-bar search, D-029): code, title, instructor. */
export function courseSearchText(course: Course): string {
  return searchText([course.code, course.title, course.instructor])
}

// ── Course management (part 3, D-055, D-059) ─────────────────────────────

/** What a student types in for a course (Add course / Edit course). */
export type CourseInput = Omit<Course, 'id'> & {
  /** The weekly study target (D-064), saved in the course's StudyProgress. Absent = leave it as it is. */
  weeklyGoalHours?: number
}

export const COURSE_LIMITS = { code: 20, title: 200, instructor: 100, description: 2000 } as const

// ── Credits (D-069) ──────────────────────────────────────────────────────

export const CREDIT_SYSTEMS: readonly CreditSystem[] = ['credit_hours', 'ects', 'none']

/** Settings → Profile → Credit system. */
export const CREDIT_SYSTEM_LABEL: Record<CreditSystem, string> = {
  credit_hours: 'Credit hours',
  ects: 'ECTS credits',
  none: 'My university doesn’t use credits',
}

export function isCreditSystem(value: unknown): value is CreditSystem {
  return typeof value === 'string' && (CREDIT_SYSTEMS as readonly string[]).includes(value)
}

/**
 * Credits are 0 to the system's maximum in half steps. The database accepts the widest range (0–30)
 * for every system, so switching systems never makes a saved course invalid; the form applies these.
 * `perCredit`: the suggested weekly self-study hours per credit (D-064: 1.5 h per credit hour;
 * 1 ECTS ≈ 27.5 h of work in total, about half self-study, over ~15 weeks ≈ 0.75 h a week).
 */
export const CREDIT_RULES: Record<CreditSystem, { max: number; perCredit: number; field: string }> = {
  credit_hours: { max: 12, perCredit: 1.5, field: 'Credit hours' },
  ects: { max: 30, perCredit: 0.75, field: 'ECTS credits' },
  none: { max: 30, perCredit: 0, field: 'Credits' },
}

export const CREDITS = { min: 0, max: 30, step: 0.5 } as const

/** "3 credit hours", "1 credit hour", "6 ECTS", "7.5 ECTS"; null when the student's system has no credits. */
export function creditsText(credits: number, system: CreditSystem): string | null {
  if (system === 'none') return null
  const amount = formatNumber(credits)
  if (system === 'ects') return `${amount} ECTS`
  return `${amount} ${credits === 1 ? 'credit hour' : 'credit hours'}`
}

/** Whether `credits` is a value a course can have: 0–`max` (default: the database's 30), in half steps. */
export function isCredits(credits: number, max: number = CREDITS.max): boolean {
  return Number.isFinite(credits) && credits >= CREDITS.min && credits <= max && Number.isInteger(credits / CREDITS.step)
}

// ── Weekly study target (D-064) ──────────────────────────────────────────

export const WEEKLY_GOAL = { min: 0.5, max: 20, step: 0.5, withoutCredits: 3 } as const

/** Is this a target a course can have: 0.5–20 h, in half hours? */
export function isWeeklyGoal(hours: number): boolean {
  return hours >= WEEKLY_GOAL.min && hours <= WEEKLY_GOAL.max && Number.isInteger(hours / WEEKLY_GOAL.step)
}

/**
 * The suggested target, in half hours: 1.5 h of self-study per credit hour (a gentler start than the
 * common guideline of about 2 h), 0.75 h per ECTS credit (D-069; 6 ECTS ≈ 3 credit hours → 4.5 h),
 * and 3 h for a course without credits or when the university doesn't use credits.
 */
export function suggestedWeeklyGoal(credits: number, system: CreditSystem = 'credit_hours'): number {
  const perCredit = CREDIT_RULES[system].perCredit
  if (!(credits > 0) || perCredit === 0) return WEEKLY_GOAL.withoutCredits
  const hours = Math.round((credits * perCredit) / WEEKLY_GOAL.step) * WEEKLY_GOAL.step
  return Math.min(WEEKLY_GOAL.max, Math.max(WEEKLY_GOAL.min, hours))
}

/** A course's progress record with this weekly target; a new course's record starts empty. */
export function withWeeklyGoal(progress: StudyProgress | undefined, courseId: ID, weeklyGoalHours: number): StudyProgress {
  const empty = { courseId, totalHoursStudied: 0, topicsCompleted: 0, totalTopics: 0, currentGrade: 0, weeklyHistory: [] }
  return { ...(progress ?? empty), weeklyGoalHours }
}

// ── Saving a course ──────────────────────────────────────────────────────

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
  if (!isCredits(input.credits)) {
    return new Error(`Credits are ${CREDITS.min} to ${CREDITS.max}, in half steps`)
  }
  if (input.weeklyGoalHours !== undefined && !isWeeklyGoal(input.weeklyGoalHours)) {
    return new Error(`A weekly study target is ${WEEKLY_GOAL.min} to ${WEEKLY_GOAL.max} hours, in half hours`)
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
    ...(input.weeklyGoalHours === undefined ? {} : { weeklyGoalHours: input.weeklyGoalHours }),
  }
}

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
