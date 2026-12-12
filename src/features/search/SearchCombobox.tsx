import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { useDismiss } from '@/hooks/useDismiss'
import { cn } from '@/lib/cn'
import { preloadPage } from '@/routes/lazyPages'
import { countResults, JUMP_TO_GROUP, searchGroups, type SearchOption } from './searchEntries'
import { SearchResults } from './SearchResults'
import { useSearchIndex } from './useSearchIndex'
import { SEARCH_SHORTCUT_ARIA, SEARCH_SHORTCUT_LABEL } from './useSearchShortcut'

interface SearchComboboxProps {
  /** Desktop: in the top bar, dropdown under the field. Mobile: the row under the top bar, dropdown full width. */
  variant: 'desktop' | 'mobile'
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The top bar focuses it for the keyboard shortcut. */
  inputRef: RefObject<HTMLInputElement | null>
  /** After a result was chosen (the mobile row closes). */
  onChoose?: () => void
  autoFocus?: boolean
  className?: string
}

const PLACEHOLDER = 'Search Scholara…'

/**
 * The top-bar search (D-029): a WAI-ARIA combobox. Focus stays in the field; ↑/↓ move the active
 * option, Enter opens it, Escape closes the list (a second Escape clears the field), Tab leaves.
 * Choosing a result clears the field and goes to the item.
 */
export function SearchCombobox({ variant, open, onOpenChange, inputRef, onChoose, autoFocus, className }: SearchComboboxProps) {
  const navigate = useNavigate()
  const rootRef = useRef<HTMLDivElement>(null)
  const listboxId = useId()
  const optionBaseId = useId()
  const { index, failed, load } = useSearchIndex()
  const [query, setQuery] = useState('')
  const [activeKey, setActiveKey] = useState<string | null>(null)

  const trimmed = query.trim()
  const groups = useMemo(() => (trimmed ? searchGroups(index, trimmed) : [JUMP_TO_GROUP]), [index, trimmed])
  const options = useMemo(() => groups.flatMap((group) => group.options), [groups])
  // With a query the first result is active, so Enter opens the best match
  const active = options.find((option) => option.key === activeKey) ?? (trimmed ? options[0] : undefined)
  const optionId = useCallback((key: string) => `${optionBaseId}-${options.findIndex((o) => o.key === key)}`, [optionBaseId, options])
  const loading = Boolean(trimmed) && !index && !failed

  const close = useCallback(() => onOpenChange(false), [onOpenChange])
  useDismiss(rootRef, open, close)

  // Keep the active option visible while moving with the arrow keys
  const activeDomId = open && active ? optionId(active.key) : undefined
  useEffect(() => {
    if (activeDomId) document.getElementById(activeDomId)?.scrollIntoView({ block: 'nearest' })
  }, [activeDomId])

  // Hovered or keyboard-highlighted result: start loading its page's code (D-035)
  const activeTo = open && active ? active.to : null
  useEffect(() => {
    if (activeTo) preloadPage(activeTo)
  }, [activeTo])

  const openList = () => {
    if (!open) onOpenChange(true)
  }

  const choose = (option: SearchOption) => {
    setQuery('')
    setActiveKey(null)
    onOpenChange(false)
    inputRef.current?.blur()
    onChoose?.()
    navigate(option.to)
  }

  const move = (step: 1 | -1) => {
    if (options.length === 0) return
    const current = active ? options.indexOf(active) : -1
    const next = current === -1 ? (step === 1 ? 0 : options.length - 1) : (current + step + options.length) % options.length
    setActiveKey(options[next].key)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault()
        if (!open) openList()
        else move(event.key === 'ArrowDown' ? 1 : -1)
        break
      case 'Enter':
        event.preventDefault()
        if (open && active) choose(active)
        break
      case 'Escape':
        // First Escape closes the list, a second one clears the field
        if (open) close()
        else if (query) setQuery('')
        break
      case 'Tab':
        if (open) close()
        break
    }
  }

  const results = countResults(groups)
  const announcement = !open || !trimmed ? '' : loading ? 'Searching…' : results === 0 ? 'No results' : `${results} ${results === 1 ? 'result' : 'results'}`

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <form role="search" onSubmit={(event) => event.preventDefault()}>
        <Input
          ref={inputRef}
          type="text"
          icon={Search}
          placeholder={PLACEHOLDER}
          aria-label="Search"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={activeDomId}
          aria-keyshortcuts={SEARCH_SHORTCUT_ARIA}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          autoFocus={autoFocus}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActiveKey(null)
            openList()
          }}
          onFocus={() => {
            openList()
            load()
          }}
          onClick={openList}
          onKeyDown={handleKeyDown}
          trailing={
            query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('')
                  setActiveKey(null)
                  inputRef.current?.focus()
                }}
                className="flex size-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            ) : variant === 'desktop' ? (
              <kbd
                aria-hidden="true"
                className="pointer-events-none rounded border border-line bg-canvas px-1.5 py-0.5 font-sans text-xs font-medium text-ink-muted"
              >
                {SEARCH_SHORTCUT_LABEL}
              </kbd>
            ) : undefined
          }
        />
      </form>

      {/* Announces the number of results while typing */}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {open && (
        <SearchResults
          id={listboxId}
          groups={groups}
          query={query}
          loading={loading}
          failed={failed && !index && Boolean(trimmed)}
          activeKey={active?.key}
          optionId={optionId}
          onHover={setActiveKey}
          onChoose={choose}
          className={
            variant === 'desktop'
              ? // Wider than the field, right-aligned under it
                'absolute top-full right-0 mt-2 w-120'
              : 'absolute inset-x-2 top-full mt-1'
          }
        />
      )}
    </div>
  )
}
