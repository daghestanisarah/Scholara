/**
 * Pure functions for the Assignments page. Assignments, projects and exams are
 * turned into one list item shape; nothing is copied or stored. Status,
 * "overdue", "due soon" and all counts are derived from the records and the time.
 */
import { matchesQuery } from '@/lib/search'
import { formatDueIn } from '@/lib/dates'
import { countdownTone } from '@/lib/academics'
import { assessmentSearchText, type AssessmentCategory, type AssessmentListItem } from '@/lib/assessments'
import type { ID, RelatedItem, StudySession } from '@/types'

/** Open work that hasn't passed its date yet. */
function isUpcoming(item: AssessmentListItem): boolean {
  return item.status === 'not_started' || item.status === 'in_progress' || item.status === 'scheduled'
}

/**
 * List order: overdue first (oldest first), then upcoming (soonest first),
 * then completed (most recent first).
 */
export function sortAssessments(items: AssessmentListItem[]): AssessmentListItem[] {
  const group = (item: AssessmentListItem) => (item.status === 'overdue' ? 0 : item.status === 'completed' ? 2 : 1)
  return [...items].sort((a, b) => {
    const byGroup = group(a) - group(b)
    if (byGroup !== 0) return byGroup
    return group(a) === 2 ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
  })
}

// ── Display text ───────────────────────────────────────────────────

/** "Overdue by 2 days" / "Due tomorrow" / "In 5 days"; "Overdue" if the time passed earlier today. */
export function dueText(item: AssessmentListItem): string {
  if (item.status === 'overdue' && item.daysRemaining >= 0) return 'Overdue'
  return formatDueIn(item.daysRemaining)
}

// ── Summary ───────────────────────────────────────────────────────────

/** "Due soon" = still upcoming and due today or within this many calendar days. */
export const DUE_SOON_WITHIN_DAYS = 3

function isDueSoon(item: AssessmentListItem): boolean {
  return isUpcoming(item) && item.daysRemaining <= DUE_SOON_WITHIN_DAYS
}

export interface AssessmentSummary {
  total: number
  dueSoon: number
  /** Of the due-soon items, those due today or tomorrow (`countdownTone` warning): the tile is amber only then (D-032). */
  dueTodayOrTomorrow: number
  overdue: number
  completed: number
}

/** Counts for the summary cards, always calculated from the full list. */
export function selectSummary(items: AssessmentListItem[]): AssessmentSummary {
  return {
    total: items.length,
    dueSoon: items.filter(isDueSoon).length,
    dueTodayOrTomorrow: items.filter((item) => isDueSoon(item) && countdownTone(item.daysRemaining, false) === 'warning').length,
    overdue: items.filter((item) => item.status === 'overdue').length,
    completed: items.filter((item) => item.status === 'completed').length,
  }
}

// ── Tabs and filters ──────────────────────────────────────────────────

export type AssessmentTab = 'all' | 'upcoming' | 'overdue' | 'completed'

export const ASSESSMENT_TABS = ['all', 'upcoming', 'overdue', 'completed'] as const satisfies readonly AssessmentTab[]

export const ASSESSMENT_TAB_LABEL: Record<AssessmentTab, string> = {
  all: 'All',
  upcoming: 'Upcoming',
  overdue: 'Overdue',
  completed: 'Completed',
}

export function matchesTab(item: AssessmentListItem, tab: AssessmentTab): boolean {
  if (tab === 'upcoming') return isUpcoming(item)
  if (tab === 'overdue') return item.status === 'overdue'
  if (tab === 'completed') return item.status === 'completed'
  return true
}

export interface AssessmentFilters {
  query: string
  courseId: ID | 'all'
  category: AssessmentCategory | 'all'
}

export const NO_FILTERS: AssessmentFilters = { query: '', courseId: 'all', category: 'all' }

export function hasActiveFilters(filters: AssessmentFilters): boolean {
  return filters.query.trim() !== '' || filters.courseId !== 'all' || filters.category !== 'all'
}

/** Search (every typed word must appear, shared rule in `lib/search`) + course + category. */
export function matchesFilters(item: AssessmentListItem, filters: AssessmentFilters): boolean {
  return (
    matchesQuery(assessmentSearchText(item), filters.query) &&
    (filters.courseId === 'all' || item.courseId === filters.courseId) &&
    (filters.category === 'all' || item.category === filters.category)
  )
}

// ── Details ───────────────────────────────────────────────────────────

/** Study sessions that work towards this item (via the session's `relatedTo`), in date order. */
export function selectRelatedSessions(sessions: StudySession[], ref: RelatedItem): StudySession[] {
  return sessions
    .filter((session) => session.relatedTo?.type === ref.type && session.relatedTo.id === ref.id)
    .sort((a, b) => a.start.localeCompare(b.start))
}
