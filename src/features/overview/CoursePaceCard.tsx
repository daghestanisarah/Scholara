import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChartNoAxesColumn } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { formatHours } from '@/lib/academics'
import { courseDetailPath } from '@/routes/paths'
import { PaceStatusTag } from '@/components/course/PaceStatusTag'
import type { CourseWeekItem } from '@/lib/courseWeek'

/** Courses shown before "Show all". */
const COLLAPSED_COUNT = 3

interface CoursePaceCardProps {
  /** Already sorted by risk (see `selectCourseWeek`). */
  items: CourseWeekItem[]
  className?: string
}

/**
 * Course pace (D-033): a compact row per course (hours vs. weekly target, a thin bar with the
 * "expected by today" tick, and the pace label only when it isn't On track). Shows the 3 courses
 * needing the most attention; "Show all" expands in place. When every course is on track, one calm line.
 */
export function CoursePaceCard({ items, className }: CoursePaceCardProps) {
  const [expanded, setExpanded] = useState(false)
  const listId = useId()
  const allOnTrack = items.every((item) => item.status === 'on_track')
  const visible = expanded ? items : allOnTrack ? [] : items.slice(0, COLLAPSED_COUNT)
  const canExpand = allOnTrack || items.length > COLLAPSED_COUNT

  return (
    <Card className={className}>
      <CardHeader
        title="Course pace"
        description={
          <>
            This week’s hours vs. your weekly target
            <span className="mt-1 flex items-center gap-1.5 text-xs">
              <span aria-hidden="true" className="h-3 w-0.5 rounded-full bg-ink" />
              where you should be by today
            </span>
          </>
        }
        action={
          items.length > 0 &&
          canExpand && (
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={expanded}
              aria-controls={expanded || !allOnTrack ? listId : undefined}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? 'Show fewer' : `Show all ${items.length} courses`}
            </Button>
          )
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={ChartNoAxesColumn}
          title="Weekly course progress isn’t available yet"
          description="Once your courses have weekly study targets, your progress will appear here."
        />
      ) : (
        <>
          {allOnTrack && !expanded && (
            <p className="text-ink">
              {items.length === 1 ? 'Your course is' : `All ${items.length} courses are`} on pace this week.
            </p>
          )}

          {visible.length > 0 && (
            <ul id={listId} className="grid gap-x-6 gap-y-1 lg:grid-cols-3">
              {visible.map((item) => (
                <li key={item.course.id}>
                  <CoursePaceRow item={item} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  )
}

function CoursePaceRow({ item }: { item: CourseWeekItem }) {
  const { course, status } = item
  const hoursText = `${formatHours(item.hoursDone)} / ${formatHours(item.hoursTarget)} h`

  return (
    // One link to the course page; the aria-label is a short summary for screen readers
    <Link
      to={courseDetailPath(course.id)}
      aria-label={`${course.code} ${course.title}: ${item.statusLabel}. ${formatHours(item.hoursDone)} of ${formatHours(item.hoursTarget)} hours studied, ${formatHours(item.expectedHours)} expected by today.`}
      className="-mx-2 block rounded-control px-2 py-2 transition-colors duration-150 hover:bg-canvas"
    >
      <div className="flex items-center justify-between gap-3 text-sm">
        <p className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 font-medium text-ink">{course.code}</span>
          {/* Title from md; hidden in the 3-column layout until there is room for it (xl) */}
          <span className="hidden truncate text-ink-muted md:inline lg:hidden xl:inline">{course.title}</span>
          {status !== 'on_track' && <PaceStatusTag status={status} label={item.statusLabel} className="shrink-0" />}
        </p>
        <span className="shrink-0 text-ink-muted tabular-nums">{hoursText}</span>
      </div>
      <ProgressBar
        size="sm"
        className="mt-2"
        value={item.actualPercent}
        marker={item.expectedPercent}
        label={`${course.code} study hours this week`}
        valueText={`${hoursText}; ${formatHours(item.expectedHours)} h expected by today`}
      />
    </Link>
  )
}
