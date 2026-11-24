import { Search } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/cn'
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

      {/* Segmented control: plain buttons with aria-pressed, so it works with keyboard and screen readers */}
      <div
        role="group"
        aria-label="Filter by weekly study pace"
        className="flex rounded-control border border-line bg-surface p-1 shadow-card"
      >
        {COURSE_FILTERS.map((option) => {
          const selected = option === filter
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => onFilterChange(option)}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 sm:flex-none',
                selected ? 'bg-primary-50 text-primary-700' : 'text-ink-muted hover:bg-canvas hover:text-ink',
              )}
            >
              {COURSE_FILTER_LABEL[option]}
              <span className={cn('text-xs tabular-nums', selected ? 'text-primary-700' : 'text-ink-muted')}>
                {counts[option]}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
