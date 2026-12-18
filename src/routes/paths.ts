/**
 * Central list of route paths. Always link with these constants instead of
 * hard-coded strings so URLs can be changed in one place.
 * Add new entries here when a page is created.
 */
import { toDateInputValue } from '@/lib/dates'

export const ROUTES = {
  OVERVIEW: '/',
  COURSES: '/courses',
  /** Route pattern. To link to a course, use `courseDetailPath(id)`. */
  COURSE_DETAIL: '/courses/:courseId',
  PLANNER: '/planner',
  /** Semester calendar (D-037) and its import flow (upload → review → save). */
  CALENDAR: '/calendar',
  CALENDAR_IMPORT: '/calendar/import',
  /** "Enter your semester dates" (D-070): the calendar typed in by hand. */
  CALENDAR_DATES: '/calendar/dates',
  ASSIGNMENTS: '/assignments',
  ASSISTANT: '/assistant',
  MATERIALS: '/materials',
  SETTINGS: '/settings',
  /** Sign-in pages, outside the app shell (D-031). */
  LOGIN: '/login',
  SIGNUP: '/signup',
  FORGOT_PASSWORD: '/forgot-password',
  /** Where a password-reset email's link leads (works signed in or out, D-058). */
  RESET_PASSWORD: '/reset-password',
} as const

/** Search parameter /login reads the page to return to after signing in from. */
export const REDIRECT_PARAM = 'redirect'

/** Sign-in page that returns to `redirect` afterwards, e.g. `/login?redirect=%2Fplanner`. */
export function loginPath(redirect?: string): string {
  if (!redirect || redirect === ROUTES.OVERVIEW) return ROUTES.LOGIN
  return `${ROUTES.LOGIN}?${REDIRECT_PARAM}=${encodeURIComponent(redirect)}`
}

/** URL of one course's detail page, e.g. `/courses/course-cs301`. */
export function courseDetailPath(courseId: string): string {
  return ROUTES.COURSE_DETAIL.replace(':courseId', encodeURIComponent(courseId))
}

/** Search parameter My Courses opens "Add course" from (the Overview's setup checklist, D-059). */
export const COURSES_ADD_PARAM = 'add'

/** My Courses with "Add course" open: `/courses?add=1`. */
export const ADD_COURSE_PATH = `${ROUTES.COURSES}?${COURSES_ADD_PARAM}=1`

/** Search parameter Study Materials reads its course filter from. */
export const MATERIALS_COURSE_PARAM = 'course'

/** Study Materials filtered to one course, e.g. `/materials?course=course-cs301`. */
export function materialsPath(courseId: string): string {
  return `${ROUTES.MATERIALS}?${MATERIALS_COURSE_PARAM}=${encodeURIComponent(courseId)}`
}

/** Search parameter Study Materials opens a material's details from (works with `?course=`). */
export const MATERIALS_MATERIAL_PARAM = 'material'

/** Study Materials with one material's details open, e.g. `/materials?material=mat-cs301-w11-slides`. */
export function materialDetailsPath(materialId: string): string {
  return `${ROUTES.MATERIALS}?${MATERIALS_MATERIAL_PARAM}=${encodeURIComponent(materialId)}`
}

/** Search parameter Assignments opens an assignment's, project's or exam's details from. */
export const ASSIGNMENTS_ITEM_PARAM = 'item'

/** Assignments with one item's details open, e.g. `/assignments?item=asg-cs315-2`. */
export function assignmentDetailsPath(itemId: string): string {
  return `${ROUTES.ASSIGNMENTS}?${ASSIGNMENTS_ITEM_PARAM}=${encodeURIComponent(itemId)}`
}

/** Search parameter the AI Assistant opens a conversation from (D-035). */
export const ASSISTANT_CONVERSATION_PARAM = 'conversation'

/** The AI Assistant with one conversation open, e.g. `/assistant?conversation=conv-1`. */
export function conversationPath(conversationId: string): string {
  return `${ROUTES.ASSISTANT}?${ASSISTANT_CONVERSATION_PARAM}=${encodeURIComponent(conversationId)}`
}

/** Search parameter the Semester calendar opens one date's details from (and jumps to its month). */
export const CALENDAR_EVENT_PARAM = 'event'

/** The Semester calendar with one date open, e.g. `/calendar?event=cal-3`. */
export function calendarEventPath(eventId: string): string {
  return `${ROUTES.CALENDAR}?${CALENDAR_EVENT_PARAM}=${encodeURIComponent(eventId)}`
}

/** Search parameter the Study Planner opens "Plan for me" from (the Overview's setup checklist, D-046). */
export const PLANNER_PLAN_PARAM = 'plan'

/** The Study Planner with "Plan for me" open: `/planner?plan=1`. */
export const PLAN_FOR_ME_PATH = `${ROUTES.PLANNER}?${PLANNER_PLAN_PARAM}=1`

/** Search parameter the Study Planner opens a week from (any day: it shows that day's Monday-week, D-051). */
export const PLANNER_WEEK_PARAM = 'week'

/** Search parameter the Study Planner opens a study session's details from, on its week (D-051). */
export const PLANNER_SESSION_PARAM = 'session'

/** The Study Planner on the week of `date`, e.g. `/planner?week=2026-12-14`. */
export function plannerWeekPath(date: Date): string {
  const day = toDateInputValue(date)
  return `${ROUTES.PLANNER}?${PLANNER_WEEK_PARAM}=${day}`
}

/** The Study Planner with one study session's details open, e.g. `/planner?session=ss-3`. */
export function sessionPath(sessionId: string): string {
  return `${ROUTES.PLANNER}?${PLANNER_SESSION_PARAM}=${encodeURIComponent(sessionId)}`
}

/** Search parameter Assignments opens a status tab from, e.g. the Overview's "+1 more overdue". */
export const ASSIGNMENTS_TAB_PARAM = 'tab'

/** Assignments opened on one status tab, e.g. `/assignments?tab=overdue`. */
export function assignmentsTabPath(tab: 'all' | 'upcoming' | 'overdue' | 'completed'): string {
  return `${ROUTES.ASSIGNMENTS}?${ASSIGNMENTS_TAB_PARAM}=${tab}`
}

/** Settings section anchors other places link to (e.g. `/settings#settings-notifications`). */
export const SETTINGS_ANCHOR = {
  profile: 'settings-profile',
  photo: 'settings-photo',
  appearance: 'settings-appearance',
  study: 'settings-study',
  calendar: 'settings-calendar',
  notifications: 'settings-notifications',
} as const

/** Settings scrolled to (and focused on) one section or control. */
export function settingsPath(anchor: (typeof SETTINGS_ANCHOR)[keyof typeof SETTINGS_ANCHOR]): string {
  return `${ROUTES.SETTINGS}#${anchor}`
}

/**
 * Search parameter My Courses, Assignments and Study Materials read their search box from when the
 * page opens (the top-bar search's "See all" rows, D-029). The URL isn't updated while typing.
 */
export const SEARCH_QUERY_PARAM = 'q'

/** A list page opened with its search box filled in, e.g. `/assignments?q=lab`. */
export function searchPagePath(
  page: typeof ROUTES.COURSES | typeof ROUTES.ASSIGNMENTS | typeof ROUTES.MATERIALS,
  query: string,
): string {
  return `${page}?${SEARCH_QUERY_PARAM}=${encodeURIComponent(query.trim())}`
}
