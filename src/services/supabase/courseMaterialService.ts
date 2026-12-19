/**
 * Course materials in Supabase (part 5, D-061): details, links, notes, the estimate, the student's
 * edit of it and the study plan. Uploaded files are in Storage (step 3d, D-071), at
 * "<user id>/<material id>.<ext>" in the materials bucket; `materials.file_path` points to it.
 * A material from before step 3d has no stored file ("File not stored yet").
 */
import { readUploadFile } from '@/lib/materialFiles'
import type { CourseMaterialService } from '@/services/courseMaterialService'
import type { CourseMaterial, FileMaterial, ID, LinkMaterial, MaterialStudyPlan, NoteMaterial } from '@/types'
import { isUuid, requireUserId, rowsOrThrow, supabase } from './client'
import type { Database, Json } from './database.types'
import { toCourseMaterial } from './rows'
import { contentTypeFor, downloadFile, removeFiles, signedLinks, storagePath, uploadFile } from './storage'

type MaterialInsert = Database['public']['Tables']['materials']['Insert']
type MaterialUpdate = Database['public']['Tables']['materials']['Update']

/** The stored file of one of the student's materials: its path and name, or null when there is none. */
async function storedFile(materialId: ID): Promise<{ path: string; fileName: string } | null> {
  if (!isUuid(materialId)) return null
  const { data, error } = await supabase().from('materials').select('file_path, file_name').eq('id', materialId).maybeSingle()
  if (error) throw error
  return data?.file_path && data.file_name ? { path: data.file_path, fileName: data.file_name } : null
}

async function requireMaterial(materialId: ID): Promise<CourseMaterial> {
  if (isUuid(materialId)) {
    const { data, error } = await supabase().from('materials').select('*').eq('id', materialId).maybeSingle()
    if (error) throw error
    if (data) return toCourseMaterial(data)
  }
  throw new Error(`Material ${materialId} not found`)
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
    // The file first, under the material's own id: a material never points to a file that isn't there
    const id = crypto.randomUUID()
    const path = storagePath(await requireUserId(), id, fileName)
    await uploadFile('materials', path, file, fileName)
    try {
      const material = await insertMaterial({
        id,
        kind: 'file',
        course_id: courseId,
        title,
        type,
        file_name: fileName,
        file_type: fileType,
        file_size_kb: fileSizeKb,
        file_path: path,
      })
      return material as FileMaterial
    } catch (error) {
      await removeFiles('materials', [path])
      throw error
    }
  },

  async createLinkMaterial({ courseId, title, type, url }) {
    return (await insertMaterial({ kind: 'link', course_id: courseId, title, type, url })) as LinkMaterial
  },

  async createNoteMaterial({ courseId, title, body }) {
    return (await insertMaterial({ kind: 'note', course_id: courseId, title, type: 'notes', body })) as NoteMaterial
  },

  async getMaterialFile(materialId) {
    const stored = await storedFile(materialId)
    if (!stored) return null
    const blob = await downloadFile('materials', stored.path)
    return new File([blob], stored.fileName, { type: contentTypeFor(stored.fileName) })
  },

  async getMaterialFileLinks(materialId) {
    const stored = await storedFile(materialId)
    return stored ? signedLinks('materials', stored.path, stored.fileName) : null
  },

  async updateMaterial(materialId, changes) {
    const material = await requireMaterial(materialId)
    const update: MaterialUpdate = {}
    if (changes.title !== undefined) update.title = changes.title
    if (changes.url !== undefined && material.kind === 'link') update.url = changes.url
    if (changes.body !== undefined && material.kind === 'note') update.body = changes.body
    return Object.keys(update).length === 0 ? material : saveMaterial(materialId, update)
  },

  async deleteMaterial(materialId) {
    await requireMaterial(materialId)
    const stored = await storedFile(materialId)
    rowsOrThrow(await supabase().from('materials').delete().eq('id', materialId).select('id').single())
    await removeFiles('materials', [stored?.path])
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
