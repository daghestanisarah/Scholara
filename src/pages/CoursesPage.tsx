import { useMemo, useState } from 'react'
import { BookOpen, CircleAlert, SearchX } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { CourseCard } from '@/features/courses/CourseCard'
import { COURSE_FILTERS, filterCourses, matchesFilter, type CourseFilter } from '@/features/courses/courseFilters'
import { COURSE_GRID } from '@/features/courses/coursesLayout'
import { CoursesSkeleton } from '@/features/courses/CoursesSkeleton'
import { CoursesToolbar } from '@/features/courses/CoursesToolbar'
import { useCoursesData } from '@/features/courses/useCoursesData'
import { useNow } from '@/hooks/useNow'
import { useSearchQueryParam } from '@/hooks/useSearchQueryParam'
import { pluralize } from '@/lib/academics'
import { NAV } from '@/routes/navigation'
import { buildCourseLookup } from '@/lib/courses'
import { selectCourseWeek } from '@/lib/courseWeek'

/** My Courses: every enrolled course with this week's study progress and next deadline. */
export default function CoursesPage() {
  const now = useNow()
  const { data, error } = useCoursesData()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<CourseFilter>('all')
  // Opened from the top-bar search's "See all" (`?q=`): search for it with nothing else hiding results
  useSearchQueryParam((linkedQuery) => {
    setQuery(linkedQuery)
    setFilter('all')
  })

  // One item per course, built with the same rules as the Overview's "This week by course"
  const items = useMemo(() => {
    if (!data) return []
    const courseWeek = selectCourseWeek(
      data.progress,
      data.sessions,
      data.assignments,
      data.projects,
      data.exams,
      buildCourseLookup(data.courses),
      now,
    )
    // A course list reads best in a stable order (enrollment order), not sorted by risk
    const order = new Map(data.courses.map((course, index) => [course.id, index]))
    return courseWeek.sort((a, b) => (order.get(a.course.id) ?? 0) - (order.get(b.course.id) ?? 0))
  }, [data, now])

  const visible = filterCourses(items, query, filter)
  const counts = Object.fromEntries(
    COURSE_FILTERS.map((option) => [option, items.filter((item) => matchesFilter(item, option)).length]),
  ) as Record<CourseFilter, number>

  const header = (
    <PageHeader
      title={NAV.courses.label}
      description="Manage your courses and keep track of your learning."
      actions={
        data && (
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink-muted shadow-card">
            <BookOpen aria-hidden="true" className="size-4 text-primary-600" />
            <span>
              <span className="font-semibold text-ink tabular-nums">{data.courses.length}</span> enrolled{' '}
              {data.courses.length === 1 ? 'course' : 'courses'}
            </span>
          </span>
        )
      }
    />
  )

  if (error) {
    return (
      <>
        {header}
        <Card>
          <EmptyState icon={CircleAlert} title="Something went wrong" description={error} />
        </Card>
      </>
    )
  }

  if (!data) {
    return (
      <>
        {header}
        <CoursesSkeleton />
      </>
    )
  }

  const isFiltered = query.trim() !== '' || filter !== 'all'
  const clearFilters = () => {
    setQuery('')
    setFilter('all')
  }

  return (
    <>
      {header}
      <CoursesToolbar query={query} onQueryChange={setQuery} filter={filter} onFilterChange={setFilter} counts={counts} />

      {/* Announced to screen readers whenever the result count changes */}
      <p aria-live="polite" className="mb-3 text-sm text-ink-muted">
        {isFiltered
          ? `Showing ${visible.length} of ${pluralize(items.length, 'course')}`
          : `${pluralize(items.length, 'course')} this semester`}
      </p>

      {visible.length > 0 ? (
        <ul className={COURSE_GRID}>
          {visible.map((item) => (
            <li key={item.course.id}>
              <CourseCard item={item} />
            </li>
          ))}
        </ul>
      ) : (
        <Card>
          <EmptyState
            icon={items.length === 0 ? BookOpen : SearchX}
            title={items.length === 0 ? 'No courses yet' : 'No courses match your search'}
            description={
              items.length === 0
                ? 'Your enrolled courses will appear here once they are available.'
                : query.trim()
                  ? `Nothing matches “${query.trim()}”. Try a course code like “CS315” or part of a name.`
                  : 'No courses fit this filter right now.'
            }
          />
          {items.length > 0 && (
            <div className="flex justify-center pb-4">
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Clear search and filters
              </Button>
            </div>
          )}
        </Card>
      )}
    </>
  )
}
