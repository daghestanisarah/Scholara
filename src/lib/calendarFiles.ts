/**
 * Rules for an academic calendar file the student uploads (D-038): a calendar file (.ics), PDF,
 * Word document or a photo/screenshot (JPG, PNG, WebP). Used by the import page (instant feedback)
 * and by aiService (final check). Reuses the signature checks of study materials and avatars.
 */
import { hasImageSignature } from './avatarImage'
import { fileExtension, formatBytes, hasExpectedSignature } from './materialFiles'

export type CalendarFileKind = 'ics' | 'pdf' | 'word' | 'image'

const EXTENSION_KIND: Record<string, CalendarFileKind> = {
  ics: 'ics',
  pdf: 'pdf',
  doc: 'word',
  docx: 'word',
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  webp: 'image',
}

export const CALENDAR_FILE_ACCEPT = [
  '.ics',
  '.pdf',
  '.doc',
  '.docx',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  'text/calendar',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
  'image/webp',
].join(',')

export const CALENDAR_FILES_TEXT = 'PDF, Word, a calendar file (.ics) or a photo (JPG, PNG, WebP)'

/** Calendar files are smaller than course materials (the calendars bucket takes 10 MB, D-071). */
export const CALENDAR_MAX_MB = 10
const CALENDAR_MAX_BYTES = CALENDAR_MAX_MB * 1024 * 1024

export function calendarFileKind(fileName: string): CalendarFileKind | null {
  return EXTENSION_KIND[fileExtension(fileName)] ?? null
}

/** Checks name and size. Returns an error message for the student, or null if the file is acceptable. */
export function checkCalendarFile(file: Pick<File, 'name' | 'size'>): string | null {
  if (!calendarFileKind(file.name)) {
    const extension = fileExtension(file.name)
    const what = extension ? `.${extension} files` : 'Files without an extension'
    return `${what} can’t be read. Choose a ${CALENDAR_FILES_TEXT}.`
  }
  if (file.size === 0) return 'This file is empty. Choose another file.'
  if (file.size > CALENDAR_MAX_BYTES) {
    return `This file is ${formatBytes(file.size)}. Files can be up to ${CALENDAR_MAX_MB} MB.`
  }
  return null
}

/** The first bytes match the extension (a renamed file isn't accepted). An .ics file starts with BEGIN:VCALENDAR. */
export function hasCalendarSignature(header: Uint8Array, fileName: string): boolean {
  switch (calendarFileKind(fileName)) {
    case 'ics': {
      const text = new TextDecoder().decode(header).replace(/^﻿/, '').trimStart()
      return text.toUpperCase().startsWith('BEGIN:VCALENDAR')
    }
    case 'pdf':
    case 'word':
      return hasExpectedSignature(header, fileName)
    case 'image':
      return hasImageSignature(header, fileName)
    default:
      return false
  }
}

/** How many bytes `hasCalendarSignature` needs (BEGIN:VCALENDAR plus a BOM and some whitespace). */
export const CALENDAR_HEADER_BYTES = 32
