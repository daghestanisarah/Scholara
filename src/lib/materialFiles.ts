/**
 * Rules for files a student can upload as study material (PDF, PowerPoint, Word).
 * Used by the upload form (instant feedback) and by the service (final check).
 */
import type { MaterialFileType } from '@/types'
import { formatNumber, formatOneDecimal } from './numbers'

/** A file that can't be used or stored, with a message for the student (shown as it is). */
export class FileRefusedError extends Error {
  override name = 'FileRefusedError'
}

export const MAX_UPLOAD_MB = 25
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024

/** Extension → format group. */
const EXTENSION_TYPE: Record<string, MaterialFileType> = {
  pdf: 'pdf',
  ppt: 'pptx',
  pptx: 'pptx',
  doc: 'docx',
  docx: 'docx',
}

/** For the file picker's `accept` attribute (extensions + MIME types). */
export const UPLOAD_ACCEPT = [
  '.pdf',
  '.ppt',
  '.pptx',
  '.doc',
  '.docx',
  'application/pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
].join(',')

export const ACCEPTED_FILES_TEXT = 'PDF, PowerPoint (.ppt, .pptx) or Word (.doc, .docx)'

/** "Lecture 3.PDF" → "pdf"; no extension → "". */
export function fileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  return dot > 0 ? fileName.slice(dot + 1).toLowerCase() : ''
}

/** Format group of a file name, or null if the extension isn't accepted. */
export function fileTypeFromName(fileName: string): MaterialFileType | null {
  return EXTENSION_TYPE[fileExtension(fileName)] ?? null
}

/** "Lecture-3_heaps.pdf" → "Lecture 3 heaps" (a starting title the student can change). */
export function titleFromFileName(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  const base = dot > 0 ? fileName.slice(0, dot) : fileName
  return base.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
}

/** 2_400_000 → "2.3 MB" */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${formatNumber(bytes, 0)} B`
  if (bytes < 1024 * 1024) return `${formatNumber(Math.round(bytes / 1024), 0)} KB`
  return `${formatOneDecimal(bytes / (1024 * 1024))} MB`
}

/** Checks name and size. Returns an error message for the student, or null if the file is acceptable. */
export function checkUploadFile(file: Pick<File, 'name' | 'size'>): string | null {
  if (!fileTypeFromName(file.name)) {
    const extension = fileExtension(file.name)
    const what = extension ? `.${extension} files` : 'Files without an extension'
    return `${what} can’t be uploaded. Choose a ${ACCEPTED_FILES_TEXT} file.`
  }
  if (file.size === 0) return 'This file is empty. Choose another file.'
  if (file.size > MAX_UPLOAD_BYTES) {
    return `This file is ${formatBytes(file.size)}. Files can be up to ${MAX_UPLOAD_MB} MB.`
  }
  return null
}

/**
 * Checks the first bytes of the file against its extension, so a renamed image or
 * text file isn't accepted as a PDF or Office document:
 * PDF starts with "%PDF"; .pptx/.docx are ZIP files ("PK\x03\x04");
 * old .ppt/.doc are OLE files (D0 CF 11 E0).
 */
export function hasExpectedSignature(header: Uint8Array, fileName: string): boolean {
  const startsWith = (bytes: number[]) => bytes.every((byte, index) => header[index] === byte)
  switch (fileExtension(fileName)) {
    case 'pdf':
      return startsWith([0x25, 0x50, 0x44, 0x46])
    case 'pptx':
    case 'docx':
      return startsWith([0x50, 0x4b, 0x03, 0x04])
    case 'ppt':
    case 'doc':
      return startsWith([0xd0, 0xcf, 0x11, 0xe0])
    default:
      return false
  }
}

/**
 * Every check an upload goes through (extension, size, first bytes), and what is saved about the
 * file. Throws an error with a message for the student when the file isn't acceptable or can't be read.
 */
export async function readUploadFile(file: File): Promise<{ fileName: string; fileType: MaterialFileType; fileSizeKb: number }> {
  const problem = checkUploadFile(file)
  const fileType = fileTypeFromName(file.name)
  if (problem || !fileType) throw new FileRefusedError(problem ?? 'This file type can’t be uploaded.')

  let header: Uint8Array
  try {
    header = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  } catch {
    throw new FileRefusedError('The file couldn’t be read. It may have been moved or deleted. Choose it again.')
  }
  if (!hasExpectedSignature(header, file.name)) {
    throw new FileRefusedError(`“${file.name}” doesn’t look like a real ${fileType === 'pdf' ? 'PDF' : fileType === 'pptx' ? 'PowerPoint' : 'Word'} file. It may be damaged or renamed.`)
  }
  return { fileName: file.name, fileType, fileSizeKb: Math.max(1, Math.round(file.size / 1024)) }
}
