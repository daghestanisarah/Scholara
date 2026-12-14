import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/dates'
import type { Course, SuggestedSession } from '@/types'
import type { BlockPosition } from './plannerTime'
import { suggestionLabel, suggestionTitle } from './suggestionText'

interface SuggestionBlockProps {
  suggestion: SuggestedSession
  course: Course | undefined
  position: BlockPosition
  /** Shows the suggestion in the review list (where it can be accepted or skipped). */
  onOpen: (suggestion: SuggestedSession) => void
}

/**
 * A suggested session on the week grid (D-043): a "ghost" block with a dashed outline, a "Suggested"
 * label and the course's accent edge. Not saved yet, so it can't be dragged; clicking it leads to the
 * suggestion in the review list.
 */
export function SuggestionBlock({ suggestion, course, position, onOpen }: SuggestionBlockProps) {
  const code = course?.code ?? 'Course'
  const label = suggestionLabel(suggestion, code)
  const roomy = position.height >= 52
  return (
    <div className="absolute inset-x-0 px-0.5" style={{ top: position.top, height: position.height }}>
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={(event) => {
          event.stopPropagation()
          onOpen(suggestion)
        }}
        className={cn(
          'flex h-full w-full overflow-hidden border border-dashed border-primary-400 bg-surface/90 text-left text-xs leading-4 transition-shadow hover:shadow-raised',
          !position.clippedTop && 'rounded-t-control',
          !position.clippedBottom && 'rounded-b-control',
        )}
      >
        <span aria-hidden="true" className={cn('w-1 shrink-0', course ? COURSE_ACCENT[course.color].line : 'bg-line-strong')} />
        <span aria-hidden="true" className="min-w-0 flex-1 px-1 py-0.5">
          <span className="flex items-center gap-1 overflow-hidden">
            <span className="shrink-0 font-semibold text-primary-700">Suggested</span>
            {roomy && <span className="truncate text-ink-muted tabular-nums">· {formatTime(suggestion.start)}</span>}
          </span>
          <span className={cn('font-medium text-ink', position.height >= 84 ? 'line-clamp-2' : 'block truncate')}>
            {suggestionTitle(suggestion, code)}
          </span>
        </span>
      </button>
    </div>
  )
}
