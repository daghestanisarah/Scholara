/**
 * Text search shared by the top-bar search and the Courses, Assignments and Study Materials
 * search boxes (D-029). Pure functions: no React, easy to test.
 *
 * Rule: case-insensitive, accents ignored, every typed word must appear somewhere in the
 * item's searchable text. Extra spaces don't matter.
 */

/** Queries shorter than this only match course codes (e.g. "c" → CS301, CS315, …). */
export const MIN_QUERY_LENGTH = 2

/** Lowercase, without accents ("Résumé" → "resume"). Keeps the length of plain Latin text. */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** The words of a query, normalized. "  Database   MIDTERM " → ["database", "midterm"]. */
export function searchWords(query: string): string[] {
  return normalizeText(query).split(/\s+/).filter(Boolean)
}

/** True when every word of the query appears in the text. An empty query matches everything. */
export function matchesQuery(text: string, query: string): boolean {
  const haystack = normalizeText(text)
  return searchWords(query).every((word) => haystack.includes(word))
}

/** Joins the searchable fields of an item into one string (empty fields are skipped). */
export function searchText(fields: (string | undefined | null)[]): string {
  return fields.filter(Boolean).join(' ')
}

/** What the ranked search needs from an item. */
export interface Searchable {
  /** Shown and highlighted; also used for "starts with" / "contains" ranking. */
  title: string
  /** Every searchable field, title included. */
  text: string
  /** Course code: the query equal to it ranks the item first (e.g. "cs315"). */
  code?: string
  /** Also matches 1-character queries, by code prefix (courses only). */
  matchesShortQuery?: boolean
}

/** Is the trimmed query too short for a full search? */
export function isShortQuery(query: string): boolean {
  return query.trim().length < MIN_QUERY_LENGTH
}

const withoutSpaces = (text: string) => normalizeText(text).replace(/\s+/g, '')

/**
 * Rank of a match, lower is better; null = no match.
 * 0 the query is the item's course code · 1 the title starts with the query ·
 * 2 the title contains the query · 3 the words only match elsewhere.
 * A query shorter than MIN_QUERY_LENGTH only matches items with `matchesShortQuery`, by code prefix.
 */
export function matchRank(item: Searchable, query: string): number | null {
  const words = searchWords(query)
  if (words.length === 0) return null
  const compactQuery = words.join('')
  const codeEquals = item.code !== undefined && withoutSpaces(item.code) === compactQuery

  if (isShortQuery(query)) {
    if (!item.matchesShortQuery || !item.code) return null
    if (codeEquals) return 0
    return withoutSpaces(item.code).startsWith(compactQuery) ? 1 : null
  }

  const haystack = normalizeText(item.text)
  if (!words.every((word) => haystack.includes(word))) return null
  if (codeEquals) return 0
  const phrase = words.join(' ')
  const title = normalizeText(item.title)
  if (title.startsWith(phrase)) return 1
  if (title.includes(phrase)) return 2
  return 3
}

/**
 * The matching items, best rank first. Items with the same rank keep their input order,
 * so callers pass them already sorted by their tie rule (e.g. nearest due date).
 */
export function rankMatches<T extends Searchable>(items: T[], query: string): T[] {
  return items
    .map((item, index) => ({ item, index, rank: matchRank(item, query) }))
    .filter((entry): entry is { item: T; index: number; rank: number } => entry.rank !== null)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.item)
}

/** A highlighted part of a title: `[start, end)` character offsets. */
export type HighlightRange = [start: number, end: number]

/**
 * Where the query's words appear in the title (first occurrence of each word), merged and in order.
 * Offsets refer to the original title, accents and all.
 */
export function highlightRanges(title: string, query: string): HighlightRange[] {
  // Normalize per character so offsets in the normalized text map back to the original
  let normalized = ''
  const origin: number[] = []
  Array.from(title).reduce((offset, char) => {
    const part = normalizeText(char)
    normalized += part
    for (let i = 0; i < part.length; i++) origin.push(offset)
    return offset + char.length
  }, 0)
  origin.push(title.length)

  const ranges: HighlightRange[] = []
  for (const word of searchWords(query)) {
    const at = normalized.indexOf(word)
    if (at === -1) continue
    const last = origin[at + word.length - 1]
    ranges.push([origin[at], last + (title.codePointAt(last)! > 0xffff ? 2 : 1)])
  }
  ranges.sort((a, b) => a[0] - b[0])
  return ranges.reduce<HighlightRange[]>((merged, range) => {
    const previous = merged.at(-1)
    if (previous && range[0] <= previous[1]) previous[1] = Math.max(previous[1], range[1])
    else merged.push([...range])
    return merged
  }, [])
}
