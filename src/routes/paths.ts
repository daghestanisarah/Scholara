/**
 * Central list of route paths. Always link with these constants instead of
 * hard-coded strings so URLs can be changed in one place.
 * Add new entries here when a page is created.
 */
export const ROUTES = {
  OVERVIEW: '/',
  COURSES: '/courses',
  /** Route pattern. To link to a course, use `courseDetailPath(id)`. */
  COURSE_DETAIL: '/courses/:courseId',
  PLANNER: '/planner',
  ASSIGNMENTS: '/assignments',
  ASSISTANT: '/assistant',
  MATERIALS: '/materials',
  NOTIFICATIONS: '/notifications',
  SETTINGS: '/settings',
} as const

/** URL of one course's detail page, e.g. `/courses/course-cs301`. */
export function courseDetailPath(courseId: string): string {
  return ROUTES.COURSE_DETAIL.replace(':courseId', encodeURIComponent(courseId))
}

/** Search parameter Study Materials reads its course filter from. */
export const MATERIALS_COURSE_PARAM = 'course'

/** Study Materials filtered to one course, e.g. `/materials?course=course-cs301`. */
export function materialsPath(courseId: string): string {
  return `${ROUTES.MATERIALS}?${MATERIALS_COURSE_PARAM}=${encodeURIComponent(courseId)}`
}
