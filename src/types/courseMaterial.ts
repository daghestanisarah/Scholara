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

/** How sure an estimate is. */
export type EstimateConfidence = 'high' | 'medium' | 'low'

/**
 * How much there is to study in a material and how hard it is, for an average student of the
 * course's level (D-041). Produced by `aiService.analyzeMaterial` (a demo estimate until the backend
 * exists, D-042) and stored as data, because the study-plan generator (phase 3) uses it.
 * Read it through `effectiveEstimate()` in `lib/materialEstimate.ts`, which applies the student's edit.
 */
export interface MaterialAnalysis {
  /** Absent = not known. */
  chapters?: number
  sections?: number
  /** PDF or Word pages (or pages of a note). */
  pages?: number
  /** PowerPoint slides. */
  slides?: number
  /** A few short topic names. */
  topics?: string[]
  /** 1–10, the fine score phase 3 uses. */
  difficulty: number
  /** Always `complexityFromDifficulty(difficulty)`: the three levels the student sees. */
  complexity: Complexity
  /** Time for an average student to understand the material (not just read it once). */
  estimatedMinutes: number
  /** 2–4 short plain-language reasons ("About 38 slides", "Level 300 course"). */
  reasons: string[]
  confidence: EstimateConfidence
  analyzedAt: ISODateString
  /** True while the estimate comes from the demo rules, not a real AI backend. */
  demo: boolean
}

/** The student's correction of the estimate. Each field set here wins over the analysis. */
export interface MaterialEstimateOverride {
  complexity?: Complexity
  estimatedMinutes?: number
  chapters?: number
  editedAt: ISODateString
}

/**
 * Set when the student adds the material to the Study Planner's "To Schedule" list.
 * Study sessions then point at the material itself (`relatedTo: { type: 'material', id }`),
 * so no copy of the material is made.
 */
export interface MaterialStudyPlan {
  /** The student's own time for the planner. Absent = follow the material's estimate (D-041). */
  estimatedMinutes?: number
  /** Absent = not set. */
  priority?: Priority
  /** Absent = follow the material's estimate. */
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
  /** Absent = not estimated yet (or the estimate failed). */
  analysis?: MaterialAnalysis
  /** Absent = the student hasn't changed the estimate. Kept when the material is re-estimated. */
  estimateOverride?: MaterialEstimateOverride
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
