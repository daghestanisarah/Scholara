import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { CLASS_TYPE_LABEL, type ClassSpan } from '@/lib/timetable'
import type { Course } from '@/types'
import type { BlockPosition } from './plannerTime'

interface ClassBlockProps {
  span: ClassSpan
  course: Course | undefined
  position: BlockPosition
}

/**
 * A class from the timetable behind the study sessions (D-039): faint, dashed and not interactive
 * (clicks go to the empty slot). Screen readers get the day's classes from the column's text instead.
 */
export function ClassBlock({ span, course, position }: ClassBlockProps) {
  const accent = course ? COURSE_ACCENT[course.color] : null
  return (
    <div
      aria-hidden="true"
      data-class-block
      className={cn(
        'pointer-events-none absolute inset-x-0.5 flex overflow-hidden border border-dashed border-line-strong bg-canvas/80 text-xs leading-4 text-ink-muted',
        !position.clippedTop && 'rounded-t-control',
        !position.clippedBottom && 'rounded-b-control',
      )}
      style={{ top: position.top, height: position.height }}
    >
      <span className={cn('w-1 shrink-0 opacity-50', accent?.line ?? 'bg-line-strong')} />
      <span className="min-w-0 flex-1 px-1 py-0.5">
        <span className="block truncate font-medium">
          {course?.code ?? 'Class'} {CLASS_TYPE_LABEL[span.meeting.type]}
        </span>
        {position.height >= 40 && span.meeting.location && <span className="block truncate">{span.meeting.location}</span>}
      </span>
    </div>
  )
}
