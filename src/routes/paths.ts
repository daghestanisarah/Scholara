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

/** Settings section anchors other places link to (e.g. `/settings#settings-notifications`). */
export const SETTINGS_ANCHOR = {
  profile: 'settings-profile',
  photo: 'settings-photo',
  notifications: 'settings-notifications',
} as const

/** Settings scrolled to (and focused on) one section or control. */
export function settingsPath(anchor: (typeof SETTINGS_ANCHOR)[keyof typeof SETTINGS_ANCHOR]): string {
  return `${ROUTES.SETTINGS}#${anchor}`
}
