/**
 * Search + filter logic for the My Courses list. Pure functions (no React),
 * so the page component only holds the current query and filter.
 */
import { courseSearchText } from '@/lib/courses'
import type { CourseWeekItem } from '@/lib/courseWeek'
import { matchesQuery } from '@/lib/search'

export type CourseFilter = 'all' | 'attention' | 'on_track'

export const COURSE_FILTER_LABEL: Record<CourseFilter, string> = {
  all: 'All',
  attention: 'Needs attention',
  on_track: 'On track',
}

export const COURSE_FILTERS = Object.keys(COURSE_FILTER_LABEL) as CourseFilter[]

/**
 * Does this course belong in the chosen filter? "Needs attention" = Needs time or Start today this
 * week. A course without a weekly target has no pace, so it is only under All.
 */
export function matchesFilter(item: CourseWeekItem, filter: CourseFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'on_track') return item.hoursTarget > 0 && item.status === 'on_track'
  return item.status !== 'on_track'
}

/** Every typed word must appear (shared rule, `lib/search`). "cs3", "database" and "CS315 data" all work. */
function matchesSearch(item: CourseWeekItem, query: string): boolean {
  return matchesQuery(courseSearchText(item.course), query)
}

export function filterCourses(items: CourseWeekItem[], query: string, filter: CourseFilter): CourseWeekItem[] {
  return items.filter((item) => matchesFilter(item, filter) && matchesSearch(item, query))
}
