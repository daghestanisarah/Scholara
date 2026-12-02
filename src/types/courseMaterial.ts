import type { Complexity, ID, ISODateString, Priority } from './common'

/** What the material is about (its role in the course). */
export type MaterialType = 'slides' | 'notes' | 'reading' | 'lab_sheet' | 'past_exam'

/**
 * File format group: `pdf`, `pptx` = any PowerPoint file (.ppt or .pptx),
 * `docx` = any Word file (.doc or .docx). The real extension stays in `fileName`.
 */
export type MaterialFileType = 'pdf' | 'pptx' | 'docx'

/** Where the material came from: synced from Moodle or added by the student (upload, link or note). */
export type MaterialSource = 'moodle' | 'upload'

/** Summary of a material (written by hand in mock data; produced by AI later). */
export interface MaterialSummary {
  generatedAt: ISODateString
  overview: string
  keyPoints: string[]
}

/**
 * Set when the student adds the material to the Study Planner's "To Schedule" list.
 * Study sessions then point at the material itself (`relatedTo: { type: 'material', id }`),
 * so no copy of the material is made.
 */
export interface MaterialStudyPlan {
  estimatedMinutes: number
  /** Absent = not set. */
  priority?: Priority
  /** Absent = not set. */
  complexity?: Complexity
  addedAt: ISODateString
}

interface MaterialBase {
  id: ID
  courseId: ID
  title: string
  type: MaterialType
  /** Teaching week the material belongs to. Absent = not tied to a week (e.g. a student upload). */
  week?: number
  uploadedAt: ISODateString
  source: MaterialSource
  /** Absent = no summary generated yet. */
  summary?: MaterialSummary
  /** Absent = not added to the Study Planner. */
  studyPlan?: MaterialStudyPlan
}

/** A document (PDF, PowerPoint or Word). */
export interface FileMaterial extends MaterialBase {
  kind: 'file'
  fileName: string
  fileType: MaterialFileType
  fileSizeKb: number
}

/** A link to an external resource (video, article, website). */
export interface LinkMaterial extends MaterialBase {
  kind: 'link'
  url: string
}

/** A personal note written in Scholara. */
export interface NoteMaterial extends MaterialBase {
  kind: 'note'
  body: string
}

export type CourseMaterial = FileMaterial | LinkMaterial | NoteMaterial

export type MaterialKind = CourseMaterial['kind']
