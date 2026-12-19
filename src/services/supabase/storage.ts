/**
 * Files in Supabase Storage (backend step 3d, D-071): three private buckets, every file under
 * "<user id>/". Opening and downloading go through signed links that work for about a minute.
 * The database refuses a file over the student's quota (`private.storage_quota_bytes()`).
 */
import { FileRefusedError, fileExtension, formatBytes } from '@/lib/materialFiles'
import { supabase } from './client'

export type StorageBucket = 'materials' | 'calendars' | 'avatars'

/** How long a signed open/download link works, in seconds. */
export const SIGNED_LINK_SECONDS = 60

/** The content type each accepted extension is stored with (the buckets accept only these). */
const CONTENT_TYPE: Record<string, string> = {
  pdf: 'application/pdf',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ics: 'text/calendar',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

/** "Lecture 3.PDF" → "application/pdf" (the browser's own type is often empty or generic). */
export function contentTypeFor(fileName: string): string {
  return CONTENT_TYPE[fileExtension(fileName)] ?? 'application/octet-stream'
}

/** `<user id>/<name>.<ext>`: the student's folder, a name of our own, the file's extension. */
export function storagePath(userId: string, name: string, fileName: string): string {
  const extension = fileExtension(fileName)
  return `${userId}/${name}${extension ? `.${extension}` : ''}`
}

/** What a failed upload means for the student. `usage`: the student's storage, for the quota message. */
export function uploadErrorMessage(error: { message?: string; statusCode?: string | number }, usage?: { used: number; quota: number }): string {
  const message = error.message ?? ''
  if (/code: 53100/.test(message)) {
    const used = usage ? ` You’re using ${formatBytes(usage.used)} of ${formatBytes(usage.quota)}.` : ''
    return `Your storage is full.${used} Delete some files to make room, then try again.`
  }
  if (String(error.statusCode) === '413' || /maximum allowed size/i.test(message)) return 'This file is too big to store. Choose a smaller file.'
  if (/mime type/i.test(message)) return 'This type of file can’t be stored. Choose another file.'
  return 'The file couldn’t be uploaded. Check your connection and try again.'
}

async function storageUsage(): Promise<{ used: number; quota: number } | undefined> {
  const { data } = await supabase().rpc('storage_usage')
  const row = data?.[0]
  return row ? { used: Number(row.used_bytes), quota: Number(row.quota_bytes) } : undefined
}

/** Stores a file; throws an error with a message for the student when Storage refuses it. */
export async function uploadFile(bucket: StorageBucket, path: string, body: Blob, fileName: string): Promise<void> {
  const contentType = contentTypeFor(fileName)
  // The client sends a Blob's own type and ignores `contentType`; browsers often give .ics or Office
  // files an empty or generic one, which the bucket refuses
  const typed = body.type === contentType ? body : new Blob([body], { type: contentType })
  const { error } = await supabase().storage.from(bucket).upload(path, typed, { contentType, upsert: false })
  if (!error) return
  const quota = /code: 53100/.test(error.message)
  throw new FileRefusedError(uploadErrorMessage(error as { message: string; statusCode?: string }, quota ? await storageUsage() : undefined))
}

/** Removes files; a failure only leaves a file behind (it still counts towards the quota), so it never throws. */
export async function removeFiles(bucket: StorageBucket, paths: (string | null | undefined)[]): Promise<void> {
  const real = paths.filter((path): path is string => Boolean(path))
  if (real.length === 0) return
  try {
    await supabase().storage.from(bucket).remove(real)
  } catch {
    // Left behind: see above
  }
}

export interface SignedLinks {
  /** Opens the file in the browser (a PDF in a new tab). */
  open: string
  /** Downloads it under `fileName`. */
  download: string
  /** When the links stop working (ms since 1970). */
  expiresAt: number
}

/** Signed links to open and download a file, valid for `SIGNED_LINK_SECONDS`. */
export async function signedLinks(bucket: StorageBucket, path: string, fileName: string): Promise<SignedLinks> {
  const expiresAt = Date.now() + SIGNED_LINK_SECONDS * 1000
  const files = supabase().storage.from(bucket)
  const [open, download] = await Promise.all([
    files.createSignedUrl(path, SIGNED_LINK_SECONDS),
    files.createSignedUrl(path, SIGNED_LINK_SECONDS, { download: fileName }),
  ])
  if (open.error) throw open.error
  if (download.error) throw download.error
  return { open: open.data.signedUrl, download: download.data.signedUrl, expiresAt }
}

/** "data:image/webp;base64,…" → the image as a Blob (decoded here: the security policy allows no fetch of data: URLs). */
export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, base64 = ''] = dataUrl.split(',', 2)
  const type = /^data:([^;]+)/.exec(head)?.[1] ?? 'application/octet-stream'
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return new Blob([bytes], { type })
}

/** The stored file itself (for the study estimate, or the profile photo). */
export async function downloadFile(bucket: StorageBucket, path: string): Promise<Blob> {
  const { data, error } = await supabase().storage.from(bucket).download(path)
  if (error) throw error
  return data
}
