/**
 * Add / edit material forms: values and validation.
 * Pure functions, so the rules are easy to read and test.
 */
import { checkUploadFile, fileTypeFromName } from '@/lib/materialFiles'
import { formatNumber } from '@/lib/numbers'
import { normalizeUrl } from '@/lib/validation'
import type { ID, MaterialType } from '@/types'

export const MATERIAL_TITLE_MAX_LENGTH = 120
export const NOTE_MAX_LENGTH = 5000
export const URL_MAX_LENGTH = 2000

export type AddMode = 'file' | 'link' | 'note'

export interface AddMaterialValues {
  mode: AddMode
  courseId: ID | ''
  title: string
  type: MaterialType
  file: File | null
  url: string
  body: string
}

export type AddMaterialErrors = Partial<Record<'courseId' | 'title' | 'file' | 'url' | 'body', string>>

export function emptyAddValues(courseId: ID | ''): AddMaterialValues {
  return { mode: 'file', courseId, title: '', type: 'reading', file: null, url: '', body: '' }
}

/** A sensible category for a file: PowerPoint → lecture slides, anything else → reading. */
export function categoryForFile(fileName: string): MaterialType {
  return fileTypeFromName(fileName) === 'pptx' ? 'slides' : 'reading'
}

export function validateTitle(title: string): string | undefined {
  const trimmed = title.trim()
  if (!trimmed) return 'Enter a title.'
  if (trimmed.length > MATERIAL_TITLE_MAX_LENGTH) return `Keep the title under ${MATERIAL_TITLE_MAX_LENGTH} characters.`
  return undefined
}

export function validateUrl(url: string): string | undefined {
  if (!url.trim()) return 'Enter the link’s web address.'
  if (url.trim().length > URL_MAX_LENGTH) return 'This address is too long.'
  if (!normalizeUrl(url)) return 'Enter a web address that starts with http:// or https://, e.g. https://example.com.'
  return undefined
}

export function validateNoteBody(body: string): string | undefined {
  if (!body.trim()) return 'Write something in your note.'
  if (body.length > NOTE_MAX_LENGTH) return `Notes can be up to ${formatNumber(NOTE_MAX_LENGTH, 0)} characters.`
  return undefined
}

export function validateAddMaterial(values: AddMaterialValues): AddMaterialErrors {
  const errors: AddMaterialErrors = {}
  if (!values.courseId) errors.courseId = 'Choose a course.'
  const titleError = validateTitle(values.title)
  if (titleError) errors.title = titleError
  if (values.mode === 'file') {
    if (!values.file) errors.file = 'Choose a file to upload.'
    else {
      const fileError = checkUploadFile(values.file)
      if (fileError) errors.file = fileError
    }
  }
  if (values.mode === 'link') {
    const urlError = validateUrl(values.url)
    if (urlError) errors.url = urlError
  }
  if (values.mode === 'note') {
    const bodyError = validateNoteBody(values.body)
    if (bodyError) errors.body = bodyError
  }
  return errors
}
