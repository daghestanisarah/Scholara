import { mockCourseMaterials } from '@/data/mock/courseMaterials'
import { mockStudySessions } from '@/data/mock/studySessions'
import { mockUploadedFiles } from '@/data/mock/uploadedFiles'
import { checkUploadFile, fileTypeFromName, hasExpectedSignature } from '@/lib/materialFiles'
import type {
  Complexity,
  CourseMaterial,
  FileMaterial,
  ID,
  LinkMaterial,
  MaterialStudyPlan,
  MaterialType,
  NoteMaterial,
  Priority,
} from '@/types'
import { courseIdSlug, mockResponse, nextMockId } from './mockApi'

export function getCourseMaterials(): Promise<CourseMaterial[]> {
  return mockResponse(mockCourseMaterials)
}

export function getMaterialsByCourse(courseId: ID): Promise<CourseMaterial[]> {
  return mockResponse(mockCourseMaterials.filter((material) => material.courseId === courseId))
}

// ── Adding materials ──────────────────────────────────────────────────
// Mock: changes the in-memory data, so new materials last until the page is reloaded.
// Later: POST requests to the backend (the file as multipart form data).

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

function newMaterialId(courseId: ID): ID {
  return nextMockId(
    `mat-${courseIdSlug(courseId)}-own`,
    mockCourseMaterials.map((material) => material.id),
  )
}

/**
 * Uploads a file chosen by the student. Checks the extension, size and the file's first
 * bytes; rejects with a message for the student if the file isn't acceptable or can't be read.
 * Mock: the file is kept in browser memory only (`mockUploadedFiles`), so it can be opened
 * until the page is reloaded.
 */
export async function uploadMaterialFile(input: UploadMaterialInput): Promise<FileMaterial> {
  const { file } = input
  const problem = checkUploadFile(file)
  const fileType = fileTypeFromName(file.name)
  if (problem || !fileType) throw new Error(problem ?? 'This file type can’t be uploaded.')

  let header: Uint8Array
  try {
    header = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  } catch {
    throw new Error('The file couldn’t be read. It may have been moved or deleted. Choose it again.')
  }
  if (!hasExpectedSignature(header, file.name)) {
    throw new Error(`“${file.name}” doesn’t look like a real ${fileType === 'pdf' ? 'PDF' : fileType === 'pptx' ? 'PowerPoint' : 'Word'} file. It may be damaged or renamed.`)
  }

  const material: FileMaterial = {
    id: newMaterialId(input.courseId),
    kind: 'file',
    courseId: input.courseId,
    title: input.title,
    type: input.type,
    fileName: file.name,
    fileType,
    fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
    uploadedAt: new Date().toISOString(),
    source: 'upload',
  }
  mockCourseMaterials.push(material)
  mockUploadedFiles.set(material.id, file)
  return mockResponse(material)
}

export function createLinkMaterial(input: NewLinkInput): Promise<LinkMaterial> {
  const material: LinkMaterial = {
    id: newMaterialId(input.courseId),
    kind: 'link',
    ...input,
    uploadedAt: new Date().toISOString(),
    source: 'upload',
  }
  mockCourseMaterials.push(material)
  return mockResponse(material)
}

export function createNoteMaterial(input: NewNoteInput): Promise<NoteMaterial> {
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
}

/**
 * The uploaded file behind a material, or null when there is none in this browser tab
 * (Moodle materials in the mock, links, notes, or files from before a reload).
 */
export function getMaterialFile(materialId: ID): Promise<File | null> {
  return Promise.resolve(mockUploadedFiles.get(materialId) ?? null)
}

// ── Changing materials ────────────────────────────────────────────────

/** What the student can change: the title of any of their own materials, a link's URL, a note's text. */
export interface MaterialChanges {
  title?: string
  url?: string
  body?: string
}

function findOwnMaterial(materialId: ID): CourseMaterial | Error {
  const material = mockCourseMaterials.find((item) => item.id === materialId)
  if (!material) return new Error(`Material ${materialId} not found`)
  if (material.source === 'moodle') return new Error('Materials from Moodle can’t be changed here')
  return material
}

/** Renames / edits one of the student's own materials. Mock: in memory. Later: a PATCH request. */
export function updateMaterial(materialId: ID, changes: MaterialChanges): Promise<CourseMaterial> {
  const material = findOwnMaterial(materialId)
  if (material instanceof Error) return Promise.reject(material)
  if (changes.title !== undefined) material.title = changes.title
  if (changes.url !== undefined && material.kind === 'link') material.url = changes.url
  if (changes.body !== undefined && material.kind === 'note') material.body = changes.body
  return mockResponse(material)
}

/**
 * Deletes one of the student's own materials and its uploaded file.
 * Study sessions linked to it are kept (the time stays planned) but no longer linked,
 * like a backend would do. Mock: in memory. Later: a DELETE request.
 */
export function deleteMaterial(materialId: ID): Promise<void> {
  const material = findOwnMaterial(materialId)
  if (material instanceof Error) return Promise.reject(material)
  mockCourseMaterials.splice(mockCourseMaterials.indexOf(material), 1)
  mockUploadedFiles.delete(materialId)
  for (const session of mockStudySessions) {
    if (session.relatedTo?.type === 'material' && session.relatedTo.id === materialId) delete session.relatedTo
  }
  return mockResponse(undefined)
}

// ── Study Planner ─────────────────────────────────────────────────────

export interface StudyPlanInput {
  estimatedMinutes: number
  priority?: Priority
  complexity?: Complexity
}

/**
 * Adds the material to the Study Planner's "To Schedule" list (or updates its estimate),
 * or removes it with `null`. Works for every material, including Moodle ones: it is the
 * student's own plan. Mock: in memory. Later: a PUT/DELETE request.
 */
export function setMaterialStudyPlan(materialId: ID, plan: StudyPlanInput | null): Promise<CourseMaterial> {
  const material = mockCourseMaterials.find((item) => item.id === materialId)
  if (!material) return Promise.reject(new Error(`Material ${materialId} not found`))
  if (plan) {
    const studyPlan: MaterialStudyPlan = {
      estimatedMinutes: plan.estimatedMinutes,
      addedAt: material.studyPlan?.addedAt ?? new Date().toISOString(),
    }
    if (plan.priority) studyPlan.priority = plan.priority
    if (plan.complexity) studyPlan.complexity = plan.complexity
    material.studyPlan = studyPlan
  } else {
    delete material.studyPlan
  }
  return mockResponse(material)
}
