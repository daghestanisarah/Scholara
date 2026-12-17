/**
 * Settings forms: values, validation and conversion to service inputs.
 * Pure functions, like the Assignments and Study Materials forms.
 */
import { formatHours } from '@/lib/academics'
import { ACADEMIC_YEARS } from '@/lib/student'
import { STUDY_TIMES, WEEKDAYS } from '@/lib/studyTimes'
import type { StudentProfilePatch } from '@/services/studentService'
import type { AcademicYear, Student, StudyPreferences, StudyTimeOfDay, Weekday } from '@/types'
import { EMAIL_MAX_LENGTH, EMAIL_PATTERN, NAME_MAX_LENGTH, normalizeUrl } from '@/lib/validation'

// ── Profile ───────────────────────────────────────────────────────────

export interface ProfileValues {
  firstName: string
  lastName: string
  preferredName: string
  email: string
  studentNumber: string
  university: string
  faculty: string
  major: string
  /** "1"…"6", "postgraduate" or "" (from the select). */
  academicYear: string
  semester: string
}

export type ProfileField = keyof ProfileValues
export type ProfileErrors = Partial<Record<ProfileField, string>>

const PROFILE_MAX_LENGTH: Record<ProfileField, number> = {
  firstName: NAME_MAX_LENGTH,
  lastName: NAME_MAX_LENGTH,
  preferredName: NAME_MAX_LENGTH,
  email: EMAIL_MAX_LENGTH,
  studentNumber: 30,
  university: 100,
  faculty: 100,
  major: 100,
  academicYear: 20,
  semester: 30,
}

/** Order used to focus the first invalid field. */
export const PROFILE_FIELDS: ProfileField[] = [
  'firstName',
  'lastName',
  'preferredName',
  'email',
  'studentNumber',
  'university',
  'faculty',
  'major',
  'academicYear',
  'semester',
]

/** Only the name and email are required: a new account can save a preferred name or photo right away. */
const REQUIRED: Partial<Record<ProfileField, string>> = {
  firstName: 'Enter your first name.',
  lastName: 'Enter your last name.',
  email: 'Enter your email address.',
}

/** Simple, permissive check: something@domain.tld, no spaces. Also used by the sign-in forms. */
export function profileToValues(student: Student): ProfileValues {
  return {
    firstName: student.firstName,
    lastName: student.lastName,
    preferredName: student.preferredName ?? '',
    email: student.email,
    studentNumber: student.studentNumber,
    university: student.university,
    faculty: student.faculty,
    major: student.major,
    academicYear: student.academicYear === undefined ? '' : String(student.academicYear),
    semester: student.semester,
  }
}

function parseAcademicYear(value: string): AcademicYear | null {
  return ACADEMIC_YEARS.find((year) => String(year) === value) ?? null
}

export function validateProfile(values: ProfileValues): ProfileErrors {
  const errors: ProfileErrors = {}
  for (const field of PROFILE_FIELDS) {
    const value = values[field].trim()
    const required = REQUIRED[field]
    if (required && !value) errors[field] = required
    else if (value.length > PROFILE_MAX_LENGTH[field]) errors[field] = `Use at most ${PROFILE_MAX_LENGTH[field]} characters.`
  }
  if (!errors.email && values.email.trim() && !EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Enter a valid email address, e.g. name@university.edu.'
  }
  if (!errors.academicYear && values.academicYear && !parseAcademicYear(values.academicYear)) {
    errors.academicYear = 'Choose your year of study.'
  }
  return errors
}

export function toProfilePatch(values: ProfileValues): StudentProfilePatch {
  const trimmed = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, value.trim()]),
  ) as unknown as ProfileValues
  return { ...trimmed, academicYear: parseAcademicYear(values.academicYear) ?? undefined }
}

/** Compares trimmed values, so adding a trailing space doesn't count as a change. */
export function sameProfile(a: ProfileValues, b: ProfileValues): boolean {
  return PROFILE_FIELDS.every((field) => a[field].trim() === b[field].trim())
}

// ── Study preferences ─────────────────────────────────────────────────

export interface PreferencesValues {
  /** Text from the number field, e.g. "3" or "2.5". */
  dailyStudyHours: string
  preferredStudyTimes: StudyTimeOfDay[]
  /** "30" | "45" | "60" | "90" | "120" */
  maxSessionMinutes: string
  studyDays: Weekday[]
}

export type PreferencesErrors = Partial<Record<keyof PreferencesValues, string>>

export const DAILY_HOURS_MIN = 0.5
export const DAILY_HOURS_MAX = 8
export const DAILY_HOURS_STEP = 0.5
export const SESSION_LENGTH_OPTIONS = [30, 45, 60, 90, 120] as const

export function preferencesToValues(preferences: StudyPreferences): PreferencesValues {
  return {
    dailyStudyHours: String(preferences.dailyStudyHours),
    preferredStudyTimes: preferences.preferredStudyTimes,
    maxSessionMinutes: String(preferences.maxSessionMinutes),
    studyDays: preferences.studyDays,
  }
}

export function validatePreferences(values: PreferencesValues): PreferencesErrors {
  const errors: PreferencesErrors = {}
  const hours = Number(values.dailyStudyHours)
  if (!values.dailyStudyHours.trim()) errors.dailyStudyHours = 'Enter how many hours you want to study per day.'
  else if (!Number.isFinite(hours) || hours < DAILY_HOURS_MIN || hours > DAILY_HOURS_MAX) {
    errors.dailyStudyHours = `Choose between ${DAILY_HOURS_MIN} and ${DAILY_HOURS_MAX} hours.`
  } else if (!Number.isInteger(hours / DAILY_HOURS_STEP)) {
    errors.dailyStudyHours = 'Use whole or half hours, e.g. 2 or 2.5.'
  }
  if (values.preferredStudyTimes.length === 0) errors.preferredStudyTimes = 'Choose at least one time of day.'
  if (!SESSION_LENGTH_OPTIONS.some((minutes) => String(minutes) === values.maxSessionMinutes)) {
    errors.maxSessionMinutes = 'Choose a session length.'
  }
  if (values.studyDays.length === 0) errors.studyDays = 'Choose at least one day.'
  return errors
}

/** Smaller differences between the courses' targets and the study preferences aren't worth a note. */
const HOURS_NOTE_MIN_GAP = 1

/**
 * How the courses' weekly targets (D-064) compare with the daily target × study days as typed, or null
 * when there is nothing to say: no targets, nearly the same, or the fields aren't filled in yet.
 */
export function courseHoursNote(values: PreferencesValues, courseHours: number): string | null {
  const errors = validatePreferences(values)
  if (courseHours <= 0 || errors.dailyStudyHours || errors.studyDays) return null
  const allowed = Number(values.dailyStudyHours) * values.studyDays.length
  if (Math.abs(allowed - courseHours) < HOURS_NOTE_MIN_GAP) return null
  return `Your courses add up to ${formatHours(courseHours)} h a week; your study preferences allow about ${formatHours(allowed)} h.`
}

/** Keeps the lists in display order (morning→night, Mon→Sun) whatever order they were clicked in. */
export function toPreferences(values: PreferencesValues): StudyPreferences {
  return {
    dailyStudyHours: Number(values.dailyStudyHours),
    preferredStudyTimes: STUDY_TIMES.filter((time) => values.preferredStudyTimes.includes(time)),
    maxSessionMinutes: Number(values.maxSessionMinutes),
    studyDays: WEEKDAYS.filter((day) => values.studyDays.includes(day)),
  }
}

export function samePreferences(a: PreferencesValues, b: PreferencesValues): boolean {
  const sameSet = <T,>(x: T[], y: T[]) => x.length === y.length && x.every((item) => y.includes(item))
  const hoursA = a.dailyStudyHours.trim()
  const hoursB = b.dailyStudyHours.trim()
  // "3" and "3.0" are the same value; an empty field is a change
  const sameHours = hoursA === hoursB || (hoursA !== '' && hoursB !== '' && Number(hoursA) === Number(hoursB))
  return (
    sameHours &&
    a.maxSessionMinutes === b.maxSessionMinutes &&
    sameSet(a.preferredStudyTimes, b.preferredStudyTimes) &&
    sameSet(a.studyDays, b.studyDays)
  )
}

// ── Moodle connection ─────────────────────────────────────────────────

export interface ConnectMoodleValues {
  siteUrl: string
  username: string
}

export type ConnectMoodleErrors = Partial<Record<keyof ConnectMoodleValues, string>>

const MOODLE_USERNAME_MAX_LENGTH = 100

export function validateConnectMoodle(values: ConnectMoodleValues): ConnectMoodleErrors {
  const errors: ConnectMoodleErrors = {}
  if (!values.siteUrl.trim()) errors.siteUrl = 'Enter your university’s Moodle address.'
  else if (!normalizeUrl(values.siteUrl)) errors.siteUrl = 'Enter a web address, e.g. moodle.university.edu.'
  if (!values.username.trim()) errors.username = 'Enter your Moodle username.'
  else if (values.username.trim().length > MOODLE_USERNAME_MAX_LENGTH) {
    errors.username = `Use at most ${MOODLE_USERNAME_MAX_LENGTH} characters.`
  } else if (/\s/.test(values.username.trim())) errors.username = 'A username can’t contain spaces.'
  return errors
}

/** "https://moodle.example.edu/" → "https://moodle.example.edu" */
export function normalizeSiteUrl(value: string): string {
  return (normalizeUrl(value) ?? value.trim()).replace(/\/$/, '')
}
