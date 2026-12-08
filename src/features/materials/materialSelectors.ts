/**
 * Study Materials: labels, icons, filters and Study Planner status, derived from the
 * material records (no copies are stored).
 */
import { FileText, FileType, Link2, NotebookPen, Presentation, type LucideIcon } from 'lucide-react'
import { formatFileSize, MATERIAL_TYPE_LABEL } from '@/features/courseDetail/courseDetailSelectors'
import { matchesQuery, searchText } from '@/lib/search'
import type { Course, CourseMaterial, ID, MaterialType, StudySession } from '@/types'

// ── Format (what the "Material type" filter and the icon use) ─────────

/** PDF, PowerPoint and Word files, personal notes and external links. */
export type MaterialFormat = 'pdf' | 'pptx' | 'docx' | 'note' | 'link'

export const MATERIAL_FORMATS: MaterialFormat[] = ['pdf', 'pptx', 'docx', 'note', 'link']

export const MATERIAL_FORMAT_LABEL: Record<MaterialFormat, string> = {
  pdf: 'PDF',
  pptx: 'PowerPoint',
  docx: 'Word',
  note: 'Personal note',
  link: 'Link',
}

/** Plural labels for the type filter. */
export const MATERIAL_FORMAT_FILTER_LABEL: Record<MaterialFormat, string> = {
  pdf: 'PDFs',
  pptx: 'PowerPoint',
  docx: 'Word documents',
  note: 'Personal notes',
  link: 'Links',
}

export const MATERIAL_FORMAT_ICON: Record<MaterialFormat, LucideIcon> = {
  pdf: FileText,
  pptx: Presentation,
  docx: FileType,
  note: NotebookPen,
  link: Link2,
}

export function materialFormat(material: CourseMaterial): MaterialFormat {
  return material.kind === 'file' ? material.fileType : material.kind
}

/** Categories a student can pick for an upload or a link (notes are always "Notes"). */
export const MATERIAL_CATEGORIES: MaterialType[] = ['slides', 'reading', 'lab_sheet', 'past_exam', 'notes']

/** File size ("3.1 MB") or the link's site ("youtube.com"); notes have none. */
export function materialDetailText(material: CourseMaterial): string | null {
  if (material.kind === 'file') return formatFileSize(material.fileSizeKb)
  if (material.kind === 'link') return linkHost(material.url)
  return null
}

/** "https://www.youtube.com/watch?v=…" → "youtube.com" */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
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

/** What a search looks through (also the top-bar search, D-029): title, file name, type, course code and title. */
export function materialSearchText(material: CourseMaterial, course: Course | undefined): string {
  return searchText([
    material.title,
    material.kind === 'file' ? material.fileName : undefined,
    MATERIAL_TYPE_LABEL[material.type],
    course?.code,
    course?.title,
  ])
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

/** Newest first. */
export function sortMaterials(materials: CourseMaterial[]): CourseMaterial[] {
  return [...materials].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt) || a.title.localeCompare(b.title))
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
