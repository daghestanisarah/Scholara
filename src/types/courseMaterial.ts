import type { ID, ISODateString } from './common'

export type MaterialType = 'slides' | 'notes' | 'reading' | 'lab_sheet' | 'past_exam'

export type MaterialFileType = 'pdf' | 'pptx' | 'docx'

/** Where the material came from: synced from Moodle or uploaded by the student. */
export type MaterialSource = 'moodle' | 'upload'

/** Summary of a material (written by hand in mock data; produced by AI later). */
export interface MaterialSummary {
  generatedAt: ISODateString
  overview: string
  keyPoints: string[]
}

export interface CourseMaterial {
  id: ID
  courseId: ID
  title: string
  type: MaterialType
  fileName: string
  fileType: MaterialFileType
  fileSizeKb: number
  /** Teaching week the material belongs to. */
  week: number
  uploadedAt: ISODateString
  source: MaterialSource
  /** Absent = no summary generated yet. */
  summary?: MaterialSummary
}
