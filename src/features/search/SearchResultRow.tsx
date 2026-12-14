import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { highlightRanges } from '@/lib/search'
import type { SearchOption } from './searchEntries'

interface SearchResultRowProps {
  id: string
  option: SearchOption
  query: string
  active: boolean
  onHover: () => void
  onChoose: () => void
}

/**
 * One option in the search listbox: an icon tile, the title with the matched words highlighted and
 * a muted meta line, or a "See all N in …" link row. Focus stays in the search field
 * (`aria-activedescendant`), so the row itself is not focusable.
 */
export function SearchResultRow({ id, option, query, active, onHover, onChoose }: SearchResultRowProps) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      // Keep focus in the field so the click doesn't close the list first
      onMouseDown={(event) => event.preventDefault()}
      onMouseMove={active ? undefined : onHover}
      onClick={onChoose}
      className={cn('flex cursor-pointer items-center gap-3 px-4 py-2', active && 'bg-primary-50/60')}
    >
      {option.kind === 'more' ? (
        <span className="flex h-7 items-center gap-1.5 text-sm font-medium text-primary-600">
          {option.label}
          <ArrowRight aria-hidden="true" className="size-4" />
        </span>
      ) : (
        <>
          <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-control', option.entry.tile)}>
            <option.entry.icon aria-hidden="true" className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-ink">
              <Highlighted text={option.entry.title} query={query} />
            </span>
            <span className="block truncate text-xs text-ink-muted">
              {option.entry.meta.map((part, index) => (
                <span key={index}>
                  {index > 0 && <span aria-hidden="true"> · </span>}
                  <span aria-hidden={part.spoken ? true : undefined} className={cn(part.tone === 'danger' && 'font-medium text-danger')}>
                    {part.text}
                  </span>
                  {part.spoken && <span className="sr-only">{part.spoken}</span>}
                </span>
              ))}
            </span>
          </span>
        </>
      )}
    </div>
  )
}

/** The title with each matched word in a `<mark>`. */
function Highlighted({ text, query }: { text: string; query: string }) {
  const ranges = highlightRanges(text, query)
  if (ranges.length === 0) return text
  const parts = []
  let from = 0
  for (const [start, end] of ranges) {
    if (start > from) parts.push(text.slice(from, start))
    parts.push(
      <mark key={start} className="rounded-sm bg-primary-100 font-semibold text-ink">
        {text.slice(start, end)}
      </mark>,
    )
    from = end
  }
  parts.push(text.slice(from))
  return parts
}
