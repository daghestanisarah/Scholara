import { mockCourseMaterials } from '@/data/mock/courseMaterials'
import { mockUploadedFiles } from '@/data/mock/uploadedFiles'
import { readUploadFile } from '@/lib/materialFiles'
import { MOODLE_MATERIAL_LOCKED } from '@/lib/studentItems'
import type {
  Complexity,
  CourseMaterial,
  FileMaterial,
  ID,
  LinkMaterial,
  MaterialAnalysis,
  MaterialEstimateOverride,
  MaterialStudyPlan,
  MaterialType,
  NoteMaterial,
  Priority,
} from '@/types'
import { announceWrites } from './dataChanges'
import { IS_SUPABASE } from './dataSource'
import { courseIdSlug, mockResponse, nextMockId } from './mockApi'
import { unlinkSessionsFrom } from './studySessionService'
import { supabaseCourseMaterialService } from './supabase/courseMaterialService'

interface NewMaterialBase {
  courseId: ID
  title: string
}

export interface UploadMaterialInput extends NewMaterialBase {
  type: MaterialType
  file: File
}

export interface NewLinkInput extends NewMaterialBase {
  type: MaterialType
  url: string
}

export type NewNoteInput = NewMaterialBase & { body: string }

/** What the student can change: the title of any of their own materials, a link's URL, a note's text. */
export interface MaterialChanges {
  title?: string
  url?: string
  body?: string
}

export interface StudyPlanInput {
  /** The student's own time. Absent = follow the material's estimate (D-041). */
  estimatedMinutes?: number
  priority?: Priority
  complexity?: Complexity
}

export type EstimateOverrideInput = Omit<MaterialEstimateOverride, 'editedAt'>

/** The course-material functions; each data source implements all of them (D-053, part 5: D-061). */
export interface CourseMaterialService {
  getCourseMaterials(): Promise<CourseMaterial[]>
  getMaterialsByCourse(courseId: ID): Promise<CourseMaterial[]>
  /**
   * Uploads a file chosen by the student. Checks the extension, size and the file's first
   * bytes; rejects with a message for the student if the file isn't acceptable or can't be read.
   * The file itself is kept in browser memory only, in both data sources (file storage comes with
   * backend step 2), so it can be opened until the page is reloaded.
   */
  uploadMaterialFile(input: UploadMaterialInput): Promise<FileMaterial>
  createLinkMaterial(input: NewLinkInput): Promise<LinkMaterial>
  createNoteMaterial(input: NewNoteInput): Promise<NoteMaterial>
  /**
   * The uploaded file behind a material, or null when there is none in this browser tab
   * (Moodle materials, links, notes, or files from before a reload).
   */
  getMaterialFile(materialId: ID): Promise<File | null>
  /** Renames / edits one of the student's own materials. */
  updateMaterial(materialId: ID, changes: MaterialChanges): Promise<CourseMaterial>
  /**
   * Deletes one of the student's own materials and its uploaded file. Study sessions linked to it
   * are kept (the time stays planned) but no longer linked.
   */
  deleteMaterial(materialId: ID): Promise<void>
  /**
   * Adds the material to the Study Planner's "To Schedule" list (or updates its estimate),
   * or removes it with `null`. Works for every material, including Moodle ones: it is the
   * student's own plan.
   */
  setMaterialStudyPlan(materialId: ID, plan: StudyPlanInput | null): Promise<CourseMaterial>
  /**
   * Stores a new estimate (from `aiService.analyzeMaterial`, D-041). The student's edit, if any, is
   * kept. Works for every material: estimates are the student's planning data.
   */
  saveMaterialAnalysis(materialId: ID, analysis: MaterialAnalysis): Promise<CourseMaterial>
  /** Saves the student's correction of the estimate, or removes it with `null` ("Reset to estimate"). */
  setEstimateOverride(materialId: ID, override: EstimateOverrideInput | null): Promise<CourseMaterial>
}

function newMaterialId(courseId: ID): ID {
  return nextMockId(
    `mat-${courseIdSlug(courseId)}-own`,
    mockCourseMaterials.map((material) => material.id),
  )
}

function findMaterial(materialId: ID): CourseMaterial | Error {
  return mockCourseMaterials.find((item) => item.id === materialId) ?? new Error(`Material ${materialId} not found`)
}

function findOwnMaterial(materialId: ID): CourseMaterial | Error {
  const material = mockCourseMaterials.find((item) => item.id === materialId)
  if (!material) return new Error(`Material ${materialId} not found`)
  if (material.source === 'moodle') return new Error(MOODLE_MATERIAL_LOCKED)
  return material
}

/** Mock: changes the in-memory data, so writes last until the page is reloaded. */
const mockCourseMaterialService: CourseMaterialService = {
  getCourseMaterials() {
    return mockResponse(mockCourseMaterials)
  },

  getMaterialsByCourse(courseId) {
    return mockResponse(mockCourseMaterials.filter((material) => material.courseId === courseId))
  },

  async uploadMaterialFile(input) {
    const fileDetails = await readUploadFile(input.file)
    const material: FileMaterial = {
      id: newMaterialId(input.courseId),
      kind: 'file',
      courseId: input.courseId,
      title: input.title,
      type: input.type,
      ...fileDetails,
      uploadedAt: new Date().toISOString(),
      source: 'upload',
    }
    mockCourseMaterials.push(material)
    mockUploadedFiles.set(material.id, input.file)
    return mockResponse(material)
  },

  createLinkMaterial(input) {
    const material: LinkMaterial = {
      id: newMaterialId(input.courseId),
      kind: 'link',
      ...input,
      uploadedAt: new Date().toISOString(),
      source: 'upload',
    }
    mockCourseMaterials.push(material)
    return mockResponse(material)
  },

  createNoteMaterial(input) {
    const material: NoteMaterial = {
      id: newMaterialId(input.courseId),
      kind: 'note',
      ...input,
      type: 'notes',
      uploadedAt: new Date().toISOString(),
      source: 'upload',
    }
    mockCourseMaterials.push(material)
    return mockResponse(material)
  },

  getMaterialFile(materialId) {
    return Promise.resolve(mockUploadedFiles.get(materialId) ?? null)
  },

  updateMaterial(materialId, changes) {
    const material = findOwnMaterial(materialId)
    if (material instanceof Error) return Promise.reject(material)
    if (changes.title !== undefined) material.title = changes.title
    if (changes.url !== undefined && material.kind === 'link') material.url = changes.url
    if (changes.body !== undefined && material.kind === 'note') material.body = changes.body
    return mockResponse(material)
  },

  deleteMaterial(materialId) {
    const material = findOwnMaterial(materialId)
    if (material instanceof Error) return Promise.reject(material)
    mockCourseMaterials.splice(mockCourseMaterials.indexOf(material), 1)
    mockUploadedFiles.delete(materialId)
    unlinkSessionsFrom({ type: 'material', id: materialId })
    return mockResponse(undefined)
  },

  setMaterialStudyPlan(materialId, plan) {
    const material = mockCourseMaterials.find((item) => item.id === materialId)
    if (!material) return Promise.reject(new Error(`Material ${materialId} not found`))
    if (plan) {
      const studyPlan: MaterialStudyPlan = { addedAt: material.studyPlan?.addedAt ?? new Date().toISOString() }
      if (plan.estimatedMinutes) studyPlan.estimatedMinutes = plan.estimatedMinutes
      if (plan.priority) studyPlan.priority = plan.priority
      if (plan.complexity) studyPlan.complexity = plan.complexity
      material.studyPlan = studyPlan
    } else {
      delete material.studyPlan
    }
    return mockResponse(material)
  },

  saveMaterialAnalysis(materialId, analysis) {
    const material = findMaterial(materialId)
    if (material instanceof Error) return Promise.reject(material)
    material.analysis = analysis
    return mockResponse(material)
  },

  setEstimateOverride(materialId, override) {
    const material = findMaterial(materialId)
    if (material instanceof Error) return Promise.reject(material)
    if (override && Object.values(override).some((value) => value !== undefined)) {
      material.estimateOverride = { ...override, editedAt: new Date().toISOString() }
    } else {
      delete material.estimateOverride
    }
    return mockResponse(material)
  },
}

export const {
  getCourseMaterials,
  getMaterialsByCourse,
  uploadMaterialFile,
  createLinkMaterial,
  createNoteMaterial,
  getMaterialFile,
  updateMaterial,
  deleteMaterial,
  setMaterialStudyPlan,
  saveMaterialAnalysis,
  setEstimateOverride,
}: CourseMaterialService = announceWrites(IS_SUPABASE ? supabaseCourseMaterialService : mockCourseMaterialService, [
  'uploadMaterialFile',
  'createLinkMaterial',
  'createNoteMaterial',
  'updateMaterial',
  'deleteMaterial',
  'setMaterialStudyPlan',
  'saveMaterialAnalysis',
  'setEstimateOverride',
])
