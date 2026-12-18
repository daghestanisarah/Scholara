/**
 * Material formats, icons, search text and order, shared by Study Materials, the AI Assistant's
 * context picker and the top-bar search (D-035).
 */
import { FileText, FileType, Link2, NotebookPen, Presentation, type LucideIcon } from 'lucide-react'
import { MATERIAL_TYPE_LABEL } from '@/lib/labels'
import { formatNumber, formatOneDecimal } from '@/lib/numbers'
import { searchText } from '@/lib/search'
import type { Course, CourseMaterial } from '@/types'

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

/** "https://www.youtube.com/watch?v=…" → "youtube.com" */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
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

/** Newest first. */
export function sortMaterials(materials: CourseMaterial[]): CourseMaterial[] {
  return [...materials].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt) || a.title.localeCompare(b.title))
}

/** 420 → "420 KB", 3150 → "3.1 MB" */
export function formatFileSize(kb: number): string {
  return kb < 1024 ? `${formatNumber(kb, 0)} KB` : `${formatOneDecimal(kb / 1024)} MB`
}
