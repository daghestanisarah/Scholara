/**
 * Course materials in Supabase (part 5, D-061): details, links, notes, the estimate, the student's
 * edit of it and the study plan are saved. The uploaded FILES are not (file storage is backend step
 * 2): they stay in this browser tab's memory, so after a reload the material is there but its file
 * isn't. The D-030 trigger refuses changes to a Moodle material's own details.
 */
import { onAccountChange } from '@/hooks/useAuth'
import { readUploadFile } from '@/lib/materialFiles'
import { MOODLE_MATERIAL_LOCKED } from '@/lib/studentItems'
import type { CourseMaterialService } from '@/services/courseMaterialService'
import type { CourseMaterial, FileMaterial, ID, LinkMaterial, MaterialStudyPlan, NoteMaterial } from '@/types'
import { isUuid, rowsOrThrow, supabase } from './client'
import type { Database, Json } from './database.types'
import { toCourseMaterial } from './rows'

type MaterialInsert = Database['public']['Tables']['materials']['Insert']
type MaterialUpdate = Database['public']['Tables']['materials']['Update']

/** Files uploaded in this tab, by material id. Made on the first upload, emptied when the account changes. */
let uploadedFiles: Map<ID, File> | undefined

function rememberFile(materialId: ID, file: File) {
  if (!uploadedFiles) {
    uploadedFiles = new Map()
    onAccountChange(() => uploadedFiles?.clear())
  }
  uploadedFiles.set(materialId, file)
}

async function requireMaterial(materialId: ID): Promise<CourseMaterial> {
  if (isUuid(materialId)) {
    const { data, error } = await supabase().from('materials').select('*').eq('id', materialId).maybeSingle()
    if (error) throw error
    if (data) return toCourseMaterial(data)
  }
  throw new Error(`Material ${materialId} not found`)
}

async function requireOwnMaterial(materialId: ID): Promise<CourseMaterial> {
  const material = await requireMaterial(materialId)
  if (material.source === 'moodle') throw new Error(MOODLE_MATERIAL_LOCKED)
  return material
}

async function insertMaterial(row: MaterialInsert): Promise<CourseMaterial> {
  return toCourseMaterial(rowsOrThrow(await supabase().from('materials').insert(row).select('*').single()))
}

async function saveMaterial(materialId: ID, update: MaterialUpdate): Promise<CourseMaterial> {
  return toCourseMaterial(rowsOrThrow(await supabase().from('materials').update(update).eq('id', materialId).select('*').single()))
}

/** A plain object for a JSON column (fields set to `undefined` are left out). */
const toJson = (value: object) => JSON.parse(JSON.stringify(value)) as Json

export const supabaseCourseMaterialService: CourseMaterialService = {
  async getCourseMaterials() {
    return rowsOrThrow(await supabase().from('materials').select('*').order('uploaded_at').order('id')).map(toCourseMaterial)
  },

  async getMaterialsByCourse(courseId) {
    if (!isUuid(courseId)) return []
    const rows = rowsOrThrow(await supabase().from('materials').select('*').eq('course_id', courseId).order('uploaded_at').order('id'))
    return rows.map(toCourseMaterial)
  },

  async uploadMaterialFile({ courseId, title, type, file }) {
    const { fileName, fileType, fileSizeKb } = await readUploadFile(file)
    const material = await insertMaterial({
      kind: 'file',
      course_id: courseId,
      title,
      type,
      file_name: fileName,
      file_type: fileType,
      file_size_kb: fileSizeKb,
    })
    rememberFile(material.id, file)
    return material as FileMaterial
  },

  async createLinkMaterial({ courseId, title, type, url }) {
    return (await insertMaterial({ kind: 'link', course_id: courseId, title, type, url })) as LinkMaterial
  },

  async createNoteMaterial({ courseId, title, body }) {
    return (await insertMaterial({ kind: 'note', course_id: courseId, title, type: 'notes', body })) as NoteMaterial
  },

  getMaterialFile(materialId) {
    return Promise.resolve(uploadedFiles?.get(materialId) ?? null)
  },

  async updateMaterial(materialId, changes) {
    const material = await requireOwnMaterial(materialId)
    const update: MaterialUpdate = {}
    if (changes.title !== undefined) update.title = changes.title
    if (changes.url !== undefined && material.kind === 'link') update.url = changes.url
    if (changes.body !== undefined && material.kind === 'note') update.body = changes.body
    return Object.keys(update).length === 0 ? material : saveMaterial(materialId, update)
  },

  async deleteMaterial(materialId) {
    await requireOwnMaterial(materialId)
    rowsOrThrow(await supabase().from('materials').delete().eq('id', materialId).select('id').single())
    uploadedFiles?.delete(materialId)
  },

  async setMaterialStudyPlan(materialId, plan) {
    const material = await requireMaterial(materialId)
    if (!plan) return saveMaterial(materialId, { study_plan: null })
    const studyPlan: MaterialStudyPlan = { addedAt: material.studyPlan?.addedAt ?? new Date().toISOString() }
    if (plan.estimatedMinutes) studyPlan.estimatedMinutes = plan.estimatedMinutes
    if (plan.priority) studyPlan.priority = plan.priority
    if (plan.complexity) studyPlan.complexity = plan.complexity
    return saveMaterial(materialId, { study_plan: toJson(studyPlan) })
  },

  async saveMaterialAnalysis(materialId, analysis) {
    await requireMaterial(materialId)
    return saveMaterial(materialId, { analysis: toJson(analysis) })
  },

  async setEstimateOverride(materialId, override) {
    await requireMaterial(materialId)
    const edited = override !== null && Object.values(override).some((value) => value !== undefined)
    return saveMaterial(materialId, {
      estimate_override: edited ? toJson({ ...override, editedAt: new Date().toISOString() }) : null,
    })
  },
}
