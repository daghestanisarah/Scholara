/**
 * Add course / Edit course (D-059): form values, validation and conversion to `CourseInput`.
 * Pure functions, like the other forms.
 */
import { COURSE_LIMITS, isWeeklyGoal, nextCourseColor, suggestedWeeklyGoal, WEEKLY_GOAL, type CourseInput } from '@/lib/courses'
import type { ClassMeetingType, Course, CourseColor, Weekday } from '@/types'

export interface MeetingValues {
  /** Stable key for the list (rows can be removed from the middle). */
  key: string
  day: Weekday
  startTime: string
  endTime: string
  type: ClassMeetingType
  location: string
}

export interface CourseFormValues {
  code: string
  title: string
  instructor: string
  /** As typed; a whole number 0–12. */
  credits: string
  /** As typed; the weekly study target in hours, 0.5–20 (D-064). */
  weeklyGoalHours: string
  /** True until the student types their own target: it then follows the credits. */
  goalFollowsCredits: boolean
  color: CourseColor
  description: string
  meetings: MeetingValues[]
}

export type CourseField = Exclude<keyof CourseFormValues, 'meetings' | 'color' | 'goalFollowsCredits'>

export interface CourseFormErrors {
  fields: Partial<Record<CourseField, string>>
  /** By meeting key. */
  meetings: Record<string, string>
}

let meetingKey = 0
export function newMeetingKey(): string {
  meetingKey += 1
  return `meeting-${meetingKey}`
}

/** A new class row: Monday 10:00–11:30 lecture (the student changes what differs). */
export function emptyMeeting(): MeetingValues {
  return { key: newMeetingKey(), day: 'monday', startTime: '10:00', endTime: '11:30', type: 'lecture', location: '' }
}

export function emptyCourseValues(existing: Pick<Course, 'color'>[]): CourseFormValues {
  return {
    code: '',
    title: '',
    instructor: '',
    credits: '3',
    weeklyGoalHours: String(suggestedWeeklyGoal(3)),
    goalFollowsCredits: true,
    color: nextCourseColor(existing),
    description: '',
    meetings: [],
  }
}

/** `weeklyGoalHours`: the course's saved target; without one the form suggests it. */
export function courseToValues(course: Course, weeklyGoalHours?: number): CourseFormValues {
  return {
    code: course.code,
    title: course.title,
    instructor: course.instructor,
    credits: String(course.credits),
    weeklyGoalHours: String(weeklyGoalHours || suggestedWeeklyGoal(course.credits)),
    goalFollowsCredits: !weeklyGoalHours,
    color: course.color,
    description: course.description,
    meetings: course.meetings.map((meeting) => ({ key: newMeetingKey(), ...meeting })),
  }
}

/** New credits; a target the student hasn't touched follows them (once they are a valid number). */
export function withCredits(values: CourseFormValues, credits: string): CourseFormValues {
  const next = { ...values, credits }
  if (values.goalFollowsCredits && creditsAreValid(credits)) next.weeklyGoalHours = String(suggestedWeeklyGoal(Number(credits)))
  return next
}

/** How the suggested target is chosen, for the field's hint. */
export function weeklyGoalHint(credits: string): string {
  const rule =
    creditsAreValid(credits) && Number(credits) === 0
      ? `${WEEKLY_GOAL.withoutCredits} h for a course without credits`
      : `${WEEKLY_GOAL.perCredit} h per credit`
  return `Suggested: ${rule}. Change it to suit you.`
}

function creditsAreValid(text: string): boolean {
  const credits = Number(text)
  return text.trim() !== '' && Number.isInteger(credits) && credits >= COURSE_LIMITS.minCredits && credits <= COURSE_LIMITS.maxCredits
}

/**
 * Field errors (empty objects = valid). `otherCodes`: the codes of the student's other courses,
 * so the same course isn't added twice (compared without case and spaces).
 */
export function validateCourse(values: CourseFormValues, otherCodes: string[]): CourseFormErrors {
  const fields: CourseFormErrors['fields'] = {}
  const code = values.code.trim()
  const normalize = (text: string) => text.replace(/\s+/g, '').toLowerCase()
  if (!code) fields.code = 'Enter the course code, e.g. CS301.'
  else if (code.length > COURSE_LIMITS.code) fields.code = `Use at most ${COURSE_LIMITS.code} characters.`
  else if (otherCodes.some((other) => normalize(other) === normalize(code))) fields.code = `You already have ${code}.`

  const title = values.title.trim()
  if (!title) fields.title = 'Enter the course title.'
  else if (title.length > COURSE_LIMITS.title) fields.title = `Use at most ${COURSE_LIMITS.title} characters.`

  if (values.instructor.trim().length > COURSE_LIMITS.instructor) fields.instructor = `Use at most ${COURSE_LIMITS.instructor} characters.`
  if (values.description.trim().length > COURSE_LIMITS.description) fields.description = `Use at most ${COURSE_LIMITS.description} characters.`

  if (!creditsAreValid(values.credits)) {
    fields.credits = `Enter a whole number from ${COURSE_LIMITS.minCredits} to ${COURSE_LIMITS.maxCredits}.`
  }

  if (values.weeklyGoalHours.trim() === '' || !isWeeklyGoal(Number(values.weeklyGoalHours))) {
    fields.weeklyGoalHours = `Enter ${WEEKLY_GOAL.min} to ${WEEKLY_GOAL.max} hours, in half hours, e.g. 4.5.`
  }

  const meetings: CourseFormErrors['meetings'] = {}
  for (const meeting of values.meetings) {
    if (!meeting.startTime || !meeting.endTime) meetings[meeting.key] = 'Enter a start and end time.'
    else if (meeting.endTime <= meeting.startTime) meetings[meeting.key] = 'The class must end after it starts.'
  }
  return { fields, meetings }
}

export function hasCourseErrors(errors: CourseFormErrors): boolean {
  return Object.keys(errors.fields).length > 0 || Object.keys(errors.meetings).length > 0
}

export function toCourseInput(values: CourseFormValues): CourseInput {
  return {
    code: values.code.trim(),
    title: values.title.trim(),
    instructor: values.instructor.trim(),
    credits: Number(values.credits),
    weeklyGoalHours: Number(values.weeklyGoalHours),
    color: values.color,
    description: values.description.trim(),
    meetings: values.meetings.map(({ day, startTime, endTime, type, location }) => ({
      day,
      startTime,
      endTime,
      type,
      location: location.trim(),
    })),
  }
}
