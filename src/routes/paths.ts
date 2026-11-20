/**
 * Central list of route paths. Always link with these constants instead of
 * hard-coded strings so URLs can be changed in one place.
 * Add new entries here when a page is created.
 */
export const ROUTES = {
  OVERVIEW: '/',
  COURSES: '/courses',
  PLANNER: '/planner',
  ASSIGNMENTS: '/assignments',
  ASSISTANT: '/assistant',
  MATERIALS: '/materials',
  NOTIFICATIONS: '/notifications',
  SETTINGS: '/settings',
} as const
