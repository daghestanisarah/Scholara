import { Search, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import type { Course, ID } from '@/types'
import { MATERIAL_FORMATS, type MaterialFormat } from '@/lib/materials'
import { hasActiveMaterialFilters, MATERIAL_FORMAT_FILTER_LABEL, type MaterialFilters } from './materialSelectors'

interface MaterialsToolbarProps {
  courses: Course[]
  /** Materials per course that match the search and type filter. */
  courseCounts: Map<ID, number>
  /** Materials of all courses that match the search and type filter. */
  totalCount: number
  filters: MaterialFilters
  onFiltersChange: (filters: MaterialFilters) => void
}

/**
 * Course chips (with counts and course accents), then search + course + type filters.
 * The chips and the course select set the same filter: chips are quick on wide screens,
 * the select is compact on phones.
 */
export function MaterialsToolbar({ courses, courseCounts, totalCount, filters, onFiltersChange }: MaterialsToolbarProps) {
  const update = (patch: Partial<MaterialFilters>) => onFiltersChange({ ...filters, ...patch })

  return (
    <div className="mb-4 space-y-3">
      <div role="group" aria-label="Filter by course" className="hidden flex-wrap gap-2 md:flex">
        <CourseChip
          label="All courses"
          count={totalCount}
          selected={filters.courseId === 'all'}
          onClick={() => update({ courseId: 'all' })}
        />
        {courses.map((course) => (
          <CourseChip
            key={course.id}
            label={course.code}
            title={course.title}
            dotClass={COURSE_ACCENT[course.color].line}
            count={courseCounts.get(course.id) ?? 0}
            selected={filters.courseId === course.id}
            onClick={() => update({ courseId: course.id })}
          />
        ))}
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <Input
          type="search"
          icon={Search}
          value={filters.query}
          onChange={(event) => update({ query: event.target.value })}
          placeholder="Search materials"
          aria-label="Search materials by title, file name or course"
          className="w-full md:max-w-xs lg:max-w-sm"
        />
        <div className="grid grid-cols-2 gap-3 md:flex">
          {/* Phones: a compact select instead of the chips (wrapped, so `hidden` doesn't clash with Field's display) */}
          <div className="md:hidden">
            <Select
              aria-label="Filter by course"
              value={filters.courseId}
              onChange={(event) => update({ courseId: event.target.value })}
            >
              <option value="all">All courses ({totalCount})</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} ({courseCounts.get(course.id) ?? 0})
                </option>
              ))}
            </Select>
          </div>
          <Select
            aria-label="Filter by material type"
            value={filters.format}
            onChange={(event) => update({ format: event.target.value as MaterialFormat | 'all' })}
            className="md:w-44"
          >
            <option value="all">All types</option>
            {MATERIAL_FORMATS.map((format) => (
              <option key={format} value={format}>
                {MATERIAL_FORMAT_FILTER_LABEL[format]}
              </option>
            ))}
          </Select>
        </div>
        {hasActiveMaterialFilters(filters) && (
          <Button
            variant="ghost"
            icon={X}
            onClick={() => onFiltersChange({ query: '', courseId: 'all', format: 'all' })}
            className="self-start md:self-auto"
          >
            Clear filters
          </Button>
        )}
      </div>
    </div>
  )
}

interface CourseChipProps {
  label: string
  title?: string
  dotClass?: string
  count: number
  selected: boolean
  onClick: () => void
}

function CourseChip({ label, title, dotClass, count, selected, onClick }: CourseChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      title={title}
      aria-label={`${label}${title ? ` ${title}` : ''}: ${count} ${count === 1 ? 'material' : 'materials'}`}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 items-center gap-2 rounded-control border px-3 text-sm font-medium transition-colors',
        selected
          ? 'border-primary-200 bg-primary-50 text-primary-700'
          : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink',
      )}
    >
      {dotClass && <span aria-hidden="true" className={cn('size-2 rounded-full', dotClass)} />}
      {label}
      <span className={cn('text-xs tabular-nums', selected ? 'text-primary-700' : 'text-ink-muted')}>{count}</span>
    </button>
  )
}
