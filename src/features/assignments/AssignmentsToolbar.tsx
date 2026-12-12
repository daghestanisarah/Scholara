import { Search, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Select } from '@/components/ui/Select'
import type { Course } from '@/types'
import { ASSESSMENT_CATEGORIES, ASSESSMENT_CATEGORY_LABEL, type AssessmentCategory } from '@/lib/assessments'
import { ASSESSMENT_TAB_LABEL, ASSESSMENT_TABS, hasActiveFilters, type AssessmentFilters, type AssessmentTab } from './assignmentSelectors'

interface AssignmentsToolbarProps {
  tab: AssessmentTab
  onTabChange: (tab: AssessmentTab) => void
  /** How many items each tab would show with the current search and filters. */
  tabCounts: Record<AssessmentTab, number>
  filters: AssessmentFilters
  onFiltersChange: (filters: AssessmentFilters) => void
  onClearFilters: () => void
  courses: Course[]
}

/** Status tabs, then search + course + type filters. Stacks on phones. */
export function AssignmentsToolbar({
  tab,
  onTabChange,
  tabCounts,
  filters,
  onFiltersChange,
  onClearFilters,
  courses,
}: AssignmentsToolbarProps) {
  const update = (patch: Partial<AssessmentFilters>) => onFiltersChange({ ...filters, ...patch })

  return (
    <div className="mb-4 space-y-3">
      <SegmentedControl
        label="Show assignments by status"
        options={ASSESSMENT_TABS.map((option) => ({
          value: option,
          label: ASSESSMENT_TAB_LABEL[option],
          count: tabCounts[option],
        }))}
        value={tab}
        onChange={onTabChange}
        gridOnMobile
        className="w-full sm:w-fit"
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <Input
          type="search"
          icon={Search}
          value={filters.query}
          onChange={(event) => update({ query: event.target.value })}
          placeholder="Search by title"
          aria-label="Search assignments by title"
          className="w-full md:max-w-xs lg:max-w-sm"
        />
        <div className="grid grid-cols-2 gap-3 md:flex">
          <Select
            aria-label="Filter by course"
            value={filters.courseId}
            onChange={(event) => update({ courseId: event.target.value })}
            className="md:w-48"
          >
            <option value="all">All courses</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code} · {course.title}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by type"
            value={filters.category}
            onChange={(event) => update({ category: event.target.value as AssessmentCategory | 'all' })}
            className="md:w-40"
          >
            <option value="all">All types</option>
            {ASSESSMENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {ASSESSMENT_CATEGORY_LABEL[category]}
              </option>
            ))}
          </Select>
        </div>
        {hasActiveFilters(filters) && (
          <Button variant="ghost" icon={X} onClick={onClearFilters} className="self-start md:self-auto">
            Clear filters
          </Button>
        )}
      </div>
    </div>
  )
}
