import { Search } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { COURSE_FILTER_LABEL, COURSE_FILTERS, type CourseFilter } from './courseFilters'

interface CoursesToolbarProps {
  query: string
  onQueryChange: (query: string) => void
  filter: CourseFilter
  onFilterChange: (filter: CourseFilter) => void
  /** How many courses each filter would show (ignoring the search). */
  counts: Record<CourseFilter, number>
}

/** Search field + "weekly pace" filter. Stacks on mobile, one row from `sm`. */
export function CoursesToolbar({ query, onQueryChange, filter, onFilterChange, counts }: CoursesToolbarProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <Input
        type="search"
        icon={Search}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder="Search by course name or code"
        aria-label="Search courses"
        className="w-full sm:max-w-sm"
      />

      <SegmentedControl
        label="Filter by weekly study pace"
        options={COURSE_FILTERS.map((option) => ({ value: option, label: COURSE_FILTER_LABEL[option], count: counts[option] }))}
        value={filter}
        onChange={onFilterChange}
      />
    </div>
  )
}
