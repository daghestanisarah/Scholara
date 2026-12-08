import { SearchX } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { cn } from '@/lib/cn'
import { SearchResultRow } from './SearchResultRow'
import type { SearchGroup, SearchOption } from './searchEntries'

interface SearchResultsProps {
  /** The listbox's ID (the field's `aria-controls`). */
  id: string
  groups: SearchGroup[]
  query: string
  /** Data still loading: shows "Searching…" (pages are already searched). */
  loading: boolean
  /** Data couldn't be loaded and nothing was loaded before. */
  failed: boolean
  activeKey: string | undefined
  optionId: (key: string) => string
  onHover: (key: string) => void
  onChoose: (option: SearchOption) => void
  className?: string
}

/** The search dropdown's contents: grouped options, "Searching…", or "No results". Same surface as the bell panel. */
export function SearchResults({
  id,
  groups,
  query,
  loading,
  failed,
  activeKey,
  optionId,
  onHover,
  onChoose,
  className,
}: SearchResultsProps) {
  const trimmed = query.trim()

  return (
    <div
      className={cn(
        'z-40 max-h-popover overflow-y-auto overscroll-contain rounded-overlay border border-line bg-surface py-1 shadow-overlay',
        className,
      )}
    >
      {loading && <p className="px-4 py-2 text-xs text-ink-muted">Searching…</p>}
      {failed && !loading && (
        <p className="px-4 py-2 text-xs text-ink-muted">Some results couldn’t be loaded. Try again in a moment.</p>
      )}

      {groups.length > 0 ? (
        <div id={id} role="listbox" aria-label={trimmed ? `Results for ${trimmed}` : 'Jump to'}>
          {groups.map((group) => (
            <div key={group.id} role="group" aria-label={trimmed ? `${group.label} (${group.total})` : group.label}>
              <div
                aria-hidden="true"
                className="flex items-center justify-between px-4 pt-2.5 pb-1 text-xs font-medium text-ink-muted"
              >
                <span>{group.label}</span>
                {trimmed && <span className="tabular-nums">{group.total}</span>}
              </div>
              {group.options.map((option) => (
                <SearchResultRow
                  key={option.key}
                  id={optionId(option.key)}
                  option={option}
                  query={trimmed}
                  active={option.key === activeKey}
                  onHover={() => onHover(option.key)}
                  onChoose={() => onChoose(option)}
                />
              ))}
            </div>
          ))}
        </div>
      ) : (
        // Still the field's `aria-controls` target, without options
        <div id={id}>
          {!loading && (
            <EmptyState
              icon={SearchX}
              title={`No results for “${trimmed}”`}
              description="Try a course code like CS315, or part of a title."
              className="py-6"
            />
          )}
        </div>
      )}
    </div>
  )
}
