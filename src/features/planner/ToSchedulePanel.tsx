import { EstimatedTime } from '@/components/material/StudyEstimateMeta'
import { useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck2, CalendarPlus, ChevronDown, Clock, Flag, GripVertical, Pencil, Plus, Search, SearchX, Trash2, X } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ComplexityMeter } from '@/components/ui/ComplexityMeter'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { TextLink } from '@/components/ui/TextLink'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatDuration } from '@/lib/dates'
import { ADD_COURSE_PATH, ROUTES } from '@/routes/paths'
import type { Course, ID } from '@/types'
import {
  NO_ITEM_FILTERS,
  PLANNER_ITEM_TYPE_LABEL,
  PLANNER_ITEM_TYPES,
  type CourseItemGroup,
  type ItemFilters,
  type PlannerItem,
  type PlannerItemType,
} from './plannerSelectors'


interface ToSchedulePanelProps {
  id: string
  groups: CourseItemGroup[]
  /** Unscheduled items in total (ignores the search and filters). */
  unscheduledCount: number
  /** False while there is nothing to study at all yet (a new account). */
  hasItems: boolean
  hasCourses: boolean
  filters: ItemFilters
  onFiltersChange: (filters: ItemFilters) => void
  /** Key of the item being dragged, to fade it. */
  draggingKey: string | null
  onItemDragStart: (event: ReactPointerEvent, item: PlannerItem) => void
  onSchedule: (item: PlannerItem) => void
  onAddTask: () => void
  /** Edit a custom task. */
  onEditTask: (item: PlannerItem) => void
  /** Delete a custom task (scheduled or not), or take an unscheduled material off the list. */
  onRemoveItem: (item: PlannerItem) => void
}

/**
 * Side panel: what the student wants to study but hasn't put on the calendar yet
 * (materials added from Study Materials, open assignments/projects, upcoming exams, custom tasks), grouped by course.
 */
export function ToSchedulePanel({
  id,
  groups,
  unscheduledCount,
  hasItems,
  hasCourses,
  filters,
  onFiltersChange,
  draggingKey,
  onItemDragStart,
  onSchedule,
  onAddTask,
  onEditTask,
  onRemoveItem,
}: ToSchedulePanelProps) {
  const [collapsed, setCollapsed] = useState<Set<ID>>(() => new Set())
  const filtered = filters.query.trim() !== '' || filters.type !== 'all'
  const shownCount = groups.reduce((total, group) => total + group.items.length, 0)

  const toggle = (courseId: ID) =>
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(courseId)) next.delete(courseId)
      else next.add(courseId)
      return next
    })

  return (
    <Card padding="none" className="flex flex-col">
      <div className="border-b border-line p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={id} tabIndex={-1} className="text-h3 text-ink focus-visible:outline-none">
              To Schedule
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              {!hasItems ? 'Nothing here yet' : unscheduledCount === 0 ? 'Everything has a session' : `${unscheduledCount} without a session`}
            </p>
          </div>
          <Button variant="secondary" size="sm" icon={Plus} onClick={onAddTask}>
            Add task
          </Button>
        </div>

        <div className="mt-3 space-y-2">
          <Input
            icon={Search}
            type="search"
            aria-label="Search materials and tasks"
            placeholder="Search materials and tasks"
            value={filters.query}
            onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Select
              aria-label="Filter by type"
              value={filters.type}
              onChange={(event) => onFiltersChange({ ...filters, type: event.target.value as PlannerItemType | 'all' })}
              className="min-w-0 flex-1"
            >
              <option value="all">All types</option>
              {PLANNER_ITEM_TYPES.map((type) => (
                <option key={type} value={type}>
                  {PLANNER_ITEM_TYPE_LABEL[type]}
                </option>
              ))}
            </Select>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-muted">
              <input
                type="checkbox"
                checked={filters.includeScheduled}
                onChange={(event) => onFiltersChange({ ...filters, includeScheduled: event.target.checked })}
                className="size-4 cursor-pointer accent-primary-600"
              />
              Show scheduled
            </label>
          </div>
        </div>
        <p className="mt-2 hidden text-xs text-ink-muted dock:block">
          Drag an item onto the calendar, or use <CalendarPlus aria-hidden="true" className="inline size-3.5" /> to pick
          a time.
        </p>
        <p className="mt-2 text-xs text-ink-muted">
          Add slides, notes and links from{' '}
          <Link to={ROUTES.MATERIALS} className="font-medium text-primary-600 hover:text-primary-700 hover:underline">
            Study Materials
          </Link>
          .
        </p>
      </div>

      <div className="min-h-0 flex-1 dock:max-h-128 dock:overflow-y-auto">
        {groups.length === 0 ? (
          <div className="p-4">
            {filtered ? (
              <>
                <EmptyState icon={SearchX} title="Nothing matches" description="Try another word or type." />
                <div className="flex justify-center">
                  <Button variant="secondary" size="sm" onClick={() => onFiltersChange(NO_ITEM_FILTERS)}>
                    Clear filters
                  </Button>
                </div>
              </>
            ) : !hasItems ? (
              <>
                <EmptyState
                  icon={CalendarPlus}
                  title="Nothing to schedule yet"
                  description={
                    hasCourses
                      ? 'Your assignments, projects, exams and study materials appear here, ready to plan.'
                      : 'Add your courses first. Their assignments, exams and study materials then appear here, ready to plan.'
                  }
                />
                <div className="flex justify-center">
                  {hasCourses ? <TextLink to={ROUTES.MATERIALS}>Go to Study Materials</TextLink> : <TextLink to={ADD_COURSE_PATH}>Add a course</TextLink>}
                </div>
              </>
            ) : (
              <>
                <EmptyState
                  icon={CalendarCheck2}
                  title="All caught up"
                  description="Every item on your list has a study session. Add a custom task, or add course materials from Study Materials."
                />
                <div className="flex justify-center">
                  <TextLink to={ROUTES.MATERIALS}>Go to Study Materials</TextLink>
                </div>
              </>
            )}
          </div>
        ) : (
          <ul aria-label={`${shownCount} items`} className="divide-y divide-line">
            {groups.map((group) => {
              const open = !collapsed.has(group.course.id)
              const listId = `${id}-${group.course.id}`
              return (
                <li key={group.course.id}>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={listId}
                    onClick={() => toggle(group.course.id)}
                    className="flex w-full items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-canvas"
                  >
                    <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', COURSE_ACCENT[group.course.color].line)} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink">{group.course.code}</span>
                      <span className="block truncate text-xs text-ink-muted">{group.course.title}</span>
                    </span>
                    <Badge>{group.items.length}</Badge>
                    <ChevronDown
                      aria-hidden="true"
                      className={cn('size-4 shrink-0 text-ink-muted transition-transform', !open && '-rotate-90')}
                    />
                  </button>
                  {open && (
                    <ul id={listId} className="space-y-2 px-4 pb-4">
                      {group.items.map((item) => (
                        <ItemRow
                          key={item.key}
                          item={item}
                          course={group.course}
                          dragging={draggingKey === item.key}
                          onDragStart={onItemDragStart}
                          onSchedule={onSchedule}
                          onEdit={onEditTask}
                          onRemove={onRemoveItem}
                        />
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Card>
  )
}

interface ItemRowProps {
  item: PlannerItem
  course: Course
  dragging: boolean
  onDragStart: (event: ReactPointerEvent, item: PlannerItem) => void
  onSchedule: (item: PlannerItem) => void
  onEdit: (item: PlannerItem) => void
  onRemove: (item: PlannerItem) => void
}

function ItemRow({ item, course, dragging, onDragStart, onSchedule, onEdit, onRemove }: ItemRowProps) {
  // Custom tasks can always be deleted (their sessions stay, unlinked); materials only while unscheduled
  const isTask = item.ref.type === 'task'
  const removable = isTask || (item.ref.type === 'material' && item.scheduledCount === 0)
  const removeLabel = item.ref.type === 'task' ? 'Delete task' : 'Remove from To Schedule'
  return (
    <li
      onPointerDown={(event) => onDragStart(event, item)}
      className={cn(
        'flex cursor-grab gap-2 rounded-control border border-line bg-surface p-2.5 transition-colors select-none hover:border-primary-200',
        dragging && 'opacity-40',
      )}
    >
      <GripVertical aria-hidden="true" className="mt-0.5 hidden size-4 shrink-0 text-ink-muted sm:block" />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-medium text-ink">{item.title}</p>
        <p className={cn('mt-0.5 truncate text-xs', item.isOverdue ? 'text-danger' : 'text-ink-muted')}>
          {course.code} · {item.detail}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <Badge>{PLANNER_ITEM_TYPE_LABEL[item.type]}</Badge>
          {item.estimatedMinutes !== undefined && (
            <Badge>
              <Clock aria-hidden="true" className="size-3" />
              {item.ref.type === 'material' ? (
                // A material's study estimate is approximate: "~2.5 h" (D-041)
                <EstimatedTime minutes={item.estimatedMinutes} prefix="Estimated" />
              ) : (
                <>
                  <span className="sr-only">Estimated</span> {formatDuration(item.estimatedMinutes)}
                </>
              )}
            </Badge>
          )}
          {item.complexity && <ComplexityMeter complexity={item.complexity} className="mx-1" />}
          {/* Only High priority is worth a mark; neutral, with a flag (D-032) */}
          {item.priority === 'high' && (
            <Badge>
              <Flag aria-hidden="true" className="size-3" />
              High priority
            </Badge>
          )}
          {/* Scheduled is a state, not a success: neutral */}
          {item.scheduledCount > 0 && (
            <Badge>
              {item.scheduledCount === 1 ? 'Scheduled' : `Scheduled ×${item.scheduledCount}`}
            </Badge>
          )}
        </div>
      </div>
      {/* Buttons don't start a drag */}
      <div className="flex shrink-0 flex-col gap-1" onPointerDown={(event) => event.stopPropagation()}>
        <Button
          variant="ghost"
          size="sm"
          icon={CalendarPlus}
          aria-label={`${item.scheduledCount > 0 ? 'Schedule another session for' : 'Schedule'} ${item.title}`}
          title={item.scheduledCount > 0 ? 'Schedule another session' : 'Schedule'}
          onClick={() => onSchedule(item)}
        />
        {isTask && (
          <Button
            variant="ghost"
            size="sm"
            icon={Pencil}
            aria-label={`Edit task: ${item.title}`}
            title="Edit task"
            onClick={() => onEdit(item)}
          />
        )}
        {removable && (
          <Button
            variant={isTask ? 'danger-ghost' : 'ghost'}
            size="sm"
            icon={isTask ? Trash2 : X}
            aria-label={`${removeLabel}: ${item.title}`}
            title={removeLabel}
            onClick={() => onRemove(item)}
          />
        )}
      </div>
    </li>
  )
}
