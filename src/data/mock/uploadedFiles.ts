import type { ID } from '@/types'

/**
 * Files the student uploaded in this browser tab, by material ID.
 * They exist only in memory: a reload clears them (and the materials that point to them).
 * The Moodle mock materials have no file here, because no real files exist for them.
 */
export const mockUploadedFiles = new Map<ID, File>()
