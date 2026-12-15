import { Sparkles } from 'lucide-react'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatDuration, formatTime } from '@/lib/dates'
import type { Course, SuggestedSession } from '@/types'
import type { BlockPosition } from './plannerTime'
import { suggestionLabel, suggestionShortTitle } from './suggestionText'

interface SuggestionBlockProps {
  suggestion: SuggestedSession
  course: Course | undefined
  position: BlockPosition
  /** Shows the suggestion in the review list (where it can be accepted or skipped). */
  onOpen: (suggestion: SuggestedSession) => void
}

/**
 * A suggested session on the week grid (D-043): laid out like a study block (course code first, then
 * the title and time) with a dashed outline and a small `Sparkles` in the corner instead of colour.
 * "Suggested" is in the accessible name and tooltip only, so narrow columns keep the course readable.
 * Not saved yet, so it can't be dragged; clicking it leads to the suggestion in the review list.
 */
export function SuggestionBlock({ suggestion, course, position, onOpen }: SuggestionBlockProps) {
  const code = course?.code ?? 'Course'
  const label = suggestionLabel(suggestion, code)
  const title = suggestionShortTitle(suggestion, code)
  const size = position.height >= 52 ? 'full' : position.height >= 34 ? 'medium' : 'small'
  const minutes = (new Date(suggestion.end).getTime() - new Date(suggestion.start).getTime()) / 60_000
  const timeText = `${formatTime(suggestion.start)}–${formatTime(suggestion.end)}`
  const mark = <Sparkles aria-hidden="true" className="size-3 shrink-0 text-primary-600" />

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
        <span aria-hidden="true" className={cn('min-w-0 flex-1 px-1', size === 'small' ? 'py-0' : 'py-0.5')}>
          {size === 'small' ? (
            <span className="flex items-center gap-1 overflow-hidden">
              <span className="shrink-0 font-semibold text-ink">{code}</span>
              <span className="min-w-0 truncate text-ink">{title}</span>
              <span className="ml-auto flex shrink-0">{mark}</span>
            </span>
          ) : (
            <>
              {/* Like the study block: the code never shortens, the time gives way first */}
              <span className="flex items-center gap-1 overflow-hidden">
                <span className="shrink-0 font-semibold text-ink">{code}</span>
                {size === 'medium' && <span className="truncate text-ink-muted tabular-nums">· {timeText}</span>}
                <span className="ml-auto flex shrink-0">{mark}</span>
              </span>
              <span className={cn('font-medium text-ink', position.height >= 84 ? 'line-clamp-2' : 'block truncate')}>{title}</span>
              {size === 'full' && (
                <span className="block truncate text-ink-muted tabular-nums">
                  {timeText} · {formatDuration(minutes)}
                </span>
              )}
            </>
          )}
        </span>
      </button>
    </div>
  )
}
