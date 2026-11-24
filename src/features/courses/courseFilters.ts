/**
 * Search + filter logic for the My Courses list. Pure functions (no React),
 * so the page component only holds the current query and filter.
 */
import type { CourseWeekItem } from '@/features/overview/overviewSelectors'

export type CourseFilter = 'all' | 'attention' | 'on_track'

export const COURSE_FILTER_LABEL: Record<CourseFilter, string> = {
  all: 'All',
  attention: 'Needs attention',
  on_track: 'On track',
}

export const COURSE_FILTERS = Object.keys(COURSE_FILTER_LABEL) as CourseFilter[]

/** Does this course belong in the chosen filter? "Needs attention" = Behind or At risk this week. */
export function matchesFilter(item: CourseWeekItem, filter: CourseFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'on_track') return item.status === 'on_track'
  return item.status !== 'on_track'
}

/** Case-insensitive match on course code or title. "cs3", "database" and "CS315 data" all work. */
export function matchesSearch(item: CourseWeekItem, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const haystack = `${item.course.code} ${item.course.title}`.toLowerCase()
  return words.every((word) => haystack.includes(word))
}

export function filterCourses(items: CourseWeekItem[], query: string, filter: CourseFilter): CourseWeekItem[] {
  return items.filter((item) => matchesFilter(item, filter) && matchesSearch(item, query))
}
