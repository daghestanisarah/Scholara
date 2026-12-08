import { useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { SEARCH_QUERY_PARAM } from '@/routes/paths'

/**
 * Reads `?q=` (the top-bar search's "See all" rows, D-029): calls `apply(query)` when the page
 * opens with it, and again when a later link brings one (e.g. "See all" while already on the
 * page). Replace navigations (closing a details dialog, changing a filter) don't apply it again,
 * so they never undo what the student typed since. The URL isn't updated while typing.
 *
 * `apply` sets the page's own state; it runs during render (React's "adjust state when a prop
 * changes" pattern), so the first paint is already filtered.
 */
export function useSearchQueryParam(apply: (query: string) => void): void {
  const location = useLocation()
  const navigationType = useNavigationType()
  const [seenKey, setSeenKey] = useState<string | null>(null)

  if (location.key !== seenKey) {
    setSeenKey(location.key)
    const query = new URLSearchParams(location.search).get(SEARCH_QUERY_PARAM)
    if (query !== null && (seenKey === null || navigationType !== 'REPLACE')) apply(query)
  }
}
