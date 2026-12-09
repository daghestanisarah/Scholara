/**
 * Search + filter logic for the My Courses list. Pure functions (no React),
 * so the page component only holds the current query and filter.
 */
import type { CourseWeekItem } from '@/features/overview/overviewSelectors'
import { matchesQuery, searchText } from '@/lib/search'
import type { Course } from '@/types'

export type CourseFilter = 'all' | 'attention' | 'on_track'

export const COURSE_FILTER_LABEL: Record<CourseFilter, string> = {
  all: 'All',
  attention: 'Needs attention',
  on_track: 'On track',
}

export const COURSE_FILTERS = Object.keys(COURSE_FILTER_LABEL) as CourseFilter[]

/** Does this course belong in the chosen filter? "Needs attention" = Needs time or Start today this week. */
export function matchesFilter(item: CourseWeekItem, filter: CourseFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'on_track') return item.status === 'on_track'
  return item.status !== 'on_track'
}

/** What a course search looks through (also the top-bar search, D-029): code, title, instructor. */
export function courseSearchText(course: Course): string {
  return searchText([course.code, course.title, course.instructor])
}

/** Every typed word must appear (shared rule, `lib/search`). "cs3", "database" and "CS315 data" all work. */
export function matchesSearch(item: CourseWeekItem, query: string): boolean {
  return matchesQuery(courseSearchText(item.course), query)
}

export function filterCourses(items: CourseWeekItem[], query: string, filter: CourseFilter): CourseWeekItem[] {
  return items.filter((item) => matchesFilter(item, filter) && matchesSearch(item, query))
}
