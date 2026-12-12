/** Course helpers shared across pages (D-035). */
import { searchText } from '@/lib/search'
import type { Course, ID } from '@/types'

export type CourseLookup = Map<ID, Course>

export function buildCourseLookup(courses: Course[]): CourseLookup {
  return new Map(courses.map((course) => [course.id, course]))
}

/** What a course search looks through (also the top-bar search, D-029): code, title, instructor. */
export function courseSearchText(course: Course): string {
  return searchText([course.code, course.title, course.instructor])
}
