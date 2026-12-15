import type { PointerEvent as ReactPointerEvent } from 'react'
import { CircleAlert, CircleCheck, Repeat, TriangleAlert } from 'lucide-react'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatDuration, formatShortDate, formatTime } from '@/lib/dates'
import { repeatsText } from '@/lib/sessionSeries'
import type { Course, StudySession } from '@/types'
import type { BlockPosition, Lane } from './plannerTime'

/** Touch screens show the resize grip on blocks at least this tall (D-049). */
const TOUCH_GRIP_MIN_HEIGHT_PX = 40

const STATUS_TEXT: Record<StudySession['status'], string> = {
  planned: 'Planned',
  completed: 'Completed',
  missed: 'Missed',
}

interface CalendarBlockProps {
  session: StudySession
  course: Course | undefined
  position: BlockPosition
  lane: Lane
  minutes: number
  /** "Overlaps another session", "Overlaps a class", … or null (D-039). */
  overlap: string | null
  draggable: boolean
  /** This block is being moved/resized: show it faded under the drop preview. */
  dimmed: boolean
  onOpen: (session: StudySession) => void
  onMoveStart: (event: ReactPointerEvent, session: StudySession) => void
  onResizeStart: (event: ReactPointerEvent, session: StudySession) => void
}

/**
 * One study session on the calendar. Click (or Enter) opens its details; drag to move,
 * drag the bottom edge to resize (touch: long-press first, D-049). The amount of text adapts to the block's height;
 * the full description is always in the accessible name.
 */
export function CalendarBlock({
  session,
  course,
  position,
  lane,
  minutes,
  overlap,
  draggable,
  dimmed,
  onOpen,
  onMoveStart,
  onResizeStart,
}: CalendarBlockProps) {
  const accent = course ? COURSE_ACCENT[course.color] : null
  const code = course?.code ?? 'Course'
  const timeText = `${formatTime(session.start)}–${formatTime(session.end)}`
  const label = [
    `${code}: ${session.title}`,
    `${formatShortDate(session.start)}, ${timeText} (${formatDuration(minutes)})`,
    STATUS_TEXT[session.status],
    session.repeat && repeatsText(session.repeat.rule),
    overlap,
  ]
    .filter(Boolean)
    .join('. ')

  const size = position.height >= 52 ? 'full' : position.height >= 34 ? 'medium' : 'small'
  const completed = session.status === 'completed'
  const missed = session.status === 'missed'

  return (
    <div
      className={cn('absolute px-0.5 transition-opacity', dimmed && 'opacity-40')}
      style={{
        top: position.top,
        height: position.height,
        left: `${(lane.index / lane.count) * 100}%`,
        width: `${100 / lane.count}%`,
      }}
    >
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        onClick={(event) => {
          event.stopPropagation()
          onOpen(session)
        }}
        onPointerDown={draggable ? (event) => onMoveStart(event, session) : undefined}
        className={cn(
          'group flex h-full w-full overflow-hidden border text-left text-xs leading-4 transition-shadow hover:shadow-raised pointer-coarse:select-none',
          !position.clippedTop && 'rounded-t-control',
          !position.clippedBottom && 'rounded-b-control',
          draggable ? 'cursor-grab' : 'cursor-pointer',
          completed
            ? 'border-line bg-surface'
            : missed
              ? 'border-dashed border-warning bg-surface'
              : cn('border-transparent', accent?.soft ?? 'bg-canvas'),
          overlap && 'ring-2 ring-warning ring-inset',
        )}
      >
        <span aria-hidden="true" className={cn('w-1 shrink-0', accent?.line ?? 'bg-line-strong', completed && 'opacity-50')} />
        <span className={cn('min-w-0 flex-1 px-1', size === 'small' ? 'py-0' : 'py-0.5')}>
          {size === 'small' ? (
            <span className="flex items-center gap-1 truncate">
              <StatusIcon status={session.status} overlaps={Boolean(overlap)} repeats={Boolean(session.repeat)} />
              <span className="shrink-0 font-semibold text-ink">{code}</span>
              <span className={cn('truncate', completed ? 'text-ink-muted' : 'text-ink')}>{session.title}</span>
            </span>
          ) : (
            <>
              {/* The course code never shortens (narrow day columns, ≥ 72px); the time and status
                  icons give way first. Missed sessions keep their dashed amber border. */}
              <span className="flex items-center gap-1 overflow-hidden">
                <span className="shrink-0 font-semibold text-ink">{code}</span>
                {size === 'medium' && <span className="truncate text-ink-muted tabular-nums">· {timeText}</span>}
                <span className="ml-auto flex min-w-0 items-center gap-0.5 overflow-hidden">
                  <StatusIcon status={session.status} overlaps={Boolean(overlap)} repeats={Boolean(session.repeat)} />
                </span>
              </span>
              <span
                className={cn(
                  'font-medium',
                  position.height >= 84 ? 'line-clamp-2' : 'block truncate',
                  completed ? 'text-ink-muted' : 'text-ink',
                )}
              >
                {session.title}
              </span>
              {size === 'full' && (
                <span className="block truncate text-ink-muted tabular-nums">
                  {timeText} · {formatDuration(minutes)}
                </span>
              )}
              {position.height >= 100 && (
                <span className={cn('block truncate', completed ? 'text-success' : missed ? 'text-warning' : 'text-ink-muted')}>
                  {STATUS_TEXT[session.status]}
                </span>
              )}
            </>
          )}
        </span>
      </button>

      {draggable && !position.clippedBottom && (
        // The keyboard alternative is the Duration field in the edit form. Touch screens show the grip
        // (long-press it, then drag) on blocks tall enough to aim at (D-049); shorter ones resize in Edit.
        <div
          aria-hidden="true"
          onPointerDown={(event) => onResizeStart(event, session)}
          onClick={(event) => event.stopPropagation()} // a click without dragging must not open "Add session"
          className={cn(
            'group/resize absolute inset-x-1 bottom-0 flex h-2 cursor-ns-resize items-end justify-center pb-0.5',
            position.height >= TOUCH_GRIP_MIN_HEIGHT_PX ? 'pointer-coarse:h-4 pointer-coarse:pb-1' : 'pointer-coarse:hidden',
          )}
        >
          <span
            data-resize-grip
            className="h-0.5 w-6 rounded-full transition-colors group-hover/resize:bg-ink-muted pointer-coarse:h-1 pointer-coarse:bg-ink-muted"
          />
        </div>
      )}
    </div>
  )
}

function StatusIcon({ status, overlaps, repeats }: { status: StudySession['status']; overlaps: boolean; repeats: boolean }) {
  return (
    <>
      {repeats && <Repeat aria-hidden="true" className="size-3 shrink-0 text-ink-muted" />}
      {overlaps && <TriangleAlert aria-hidden="true" className="size-3 shrink-0 text-warning" />}
      {status === 'completed' && <CircleCheck aria-hidden="true" className="size-3 shrink-0 text-success" />}
      {status === 'missed' && <CircleAlert aria-hidden="true" className="size-3 shrink-0 text-warning" />}
    </>
  )
}
