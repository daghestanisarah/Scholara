/**
 * Study Materials: labels, icons, filters and Study Planner status, derived from the
 * material records (no copies are stored).
 */
import { linkHost, materialFormat, materialSearchText, formatFileSize, type MaterialFormat } from '@/lib/materials'
import { matchesQuery } from '@/lib/search'
import type { Course, CourseMaterial, ID, MaterialType, StudySession } from '@/types'

// ── Format (what the "Material type" filter and the icon use) ─────────

/** Plural labels for the type filter. */
export const MATERIAL_FORMAT_FILTER_LABEL: Record<MaterialFormat, string> = {
  pdf: 'PDFs',
  pptx: 'PowerPoint',
  docx: 'Word documents',
  note: 'Personal notes',
  link: 'Links',
}

/** Categories a student can pick for an upload or a link (notes are always "Notes"). */
export const MATERIAL_CATEGORIES: MaterialType[] = ['slides', 'reading', 'lab_sheet', 'past_exam', 'notes']

/** File size ("3.1 MB") or the link's site ("youtube.com"); notes have none. */
export function materialDetailText(material: CourseMaterial): string | null {
  if (material.kind === 'file') return formatFileSize(material.fileSizeKb)
  if (material.kind === 'link') return linkHost(material.url)
  return null
}

/** Students change only what they added; Moodle materials come from the course. */
export function isOwnMaterial(material: CourseMaterial): boolean {
  return material.source === 'upload'
}

// ── Filters ───────────────────────────────────────────────────────────

export interface MaterialFilters {
  query: string
  courseId: ID | 'all'
  format: MaterialFormat | 'all'
}

export const NO_MATERIAL_FILTERS: MaterialFilters = { query: '', courseId: 'all', format: 'all' }

export function hasActiveMaterialFilters(filters: MaterialFilters): boolean {
  return filters.query.trim() !== '' || filters.courseId !== 'all' || filters.format !== 'all'
}

/** Search (every typed word must appear, shared rule in `lib/search`) + material type. */
export function matchesSearchAndFormat(
  material: CourseMaterial,
  filters: Pick<MaterialFilters, 'query' | 'format'>,
  course: Course | undefined,
): boolean {
  if (filters.format !== 'all' && materialFormat(material) !== filters.format) return false
  return matchesQuery(materialSearchText(material, course), filters.query)
}

/** How many materials each course has (after search and type filters), keyed by course ID. */
export function countByCourse(materials: CourseMaterial[]): Map<ID, number> {
  const counts = new Map<ID, number>()
  for (const material of materials) counts.set(material.courseId, (counts.get(material.courseId) ?? 0) + 1)
  return counts
}

// ── Study Planner status ──────────────────────────────────────────────

export type PlannerStatus =
  | { state: 'none' }
  /** On the "To Schedule" list, no session yet. */
  | { state: 'to_schedule' }
  /** At least one study session covers it. */
  | { state: 'scheduled'; sessionCount: number }

/** Sessions linked to each material, keyed by material ID. */
export function sessionsByMaterial(sessions: StudySession[]): Map<ID, StudySession[]> {
  const map = new Map<ID, StudySession[]>()
  for (const session of sessions) {
    if (session.relatedTo?.type !== 'material') continue
    const list = map.get(session.relatedTo.id) ?? []
    list.push(session)
    map.set(session.relatedTo.id, list)
  }
  return map
}

export function plannerStatus(material: CourseMaterial, linkedSessions: StudySession[] | undefined): PlannerStatus {
  if (linkedSessions && linkedSessions.length > 0) return { state: 'scheduled', sessionCount: linkedSessions.length }
  return material.studyPlan ? { state: 'to_schedule' } : { state: 'none' }
}
