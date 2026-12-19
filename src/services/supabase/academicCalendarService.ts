/**
 * The semester calendar in Supabase (part 6, D-062): one `academic_calendars` row per student and its
 * `academic_events`. Replacing a calendar and adding the first date are one database function each,
 * so a failure never leaves half a calendar. An imported file is stored in the calendars bucket
 * (D-071) and replaced or removed with its calendar.
 */
import { ACADEMIC_EVENT_GONE, sortEvents } from '@/lib/academicCalendar'
import type { AcademicCalendarService } from '@/services/academicCalendarService'
import type { AcademicCalendar, ID } from '@/types'
import { isUuid, requireUserId, rowsOrThrow, supabase } from './client'
import { academicEventChangesToRow, academicEventToJson, toAcademicCalendar, toAcademicEvent } from './rows'
import { removeFiles, signedLinks, storagePath, uploadFile } from './storage'

async function readCalendar(): Promise<AcademicCalendar | null> {
  const [calendar, events] = await Promise.all([
    supabase().from('academic_calendars').select('*').maybeSingle(),
    supabase().from('academic_events').select('*').order('start_date').order('id'),
  ])
  if (calendar.error) throw calendar.error
  return calendar.data ? toAcademicCalendar(calendar.data, sortEvents(rowsOrThrow(events).map(toAcademicEvent))) : null
}

/** `data` of a write to one event: null means there is no such date (any more). */
function found<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw error
  if (data === null) throw new Error(ACADEMIC_EVENT_GONE)
  return data
}

/** The stored file of the student's calendar, if any. */
async function calendarFile(): Promise<{ path: string; fileName: string } | null> {
  const { data, error } = await supabase().from('academic_calendars').select('file_path, file_name').maybeSingle()
  if (error) throw error
  return data?.file_path ? { path: data.file_path, fileName: data.file_name ?? 'calendar' } : null
}

function requireUuid(eventId: ID) {
  if (!isUuid(eventId)) throw new Error(ACADEMIC_EVENT_GONE)
}

export const supabaseAcademicCalendarService: AcademicCalendarService = {
  getAcademicCalendar: readCalendar,

  async saveAcademicCalendar({ events, fileName, file, semester, keepUpload }) {
    const previous = keepUpload ? null : await calendarFile()
    // A new file under a new name: the old one stays until the calendar that points to it is replaced
    const path = file && !keepUpload ? storagePath(await requireUserId(), `calendar-${crypto.randomUUID()}`, file.name) : null
    if (path && file) await uploadFile('calendars', path, file, file.name)
    const { error } = await supabase().rpc('save_academic_calendar', {
      p_events: events.map(academicEventToJson),
      ...(fileName ? { p_file_name: fileName } : {}),
      ...(semester !== undefined ? { p_semester: semester } : {}),
      ...(keepUpload ? { p_keep_upload: true } : {}),
      ...(path ? { p_file_path: path } : {}),
    })
    if (error) {
      await removeFiles('calendars', [path])
      throw error
    }
    await removeFiles('calendars', [previous?.path])
    const saved = await readCalendar()
    if (!saved) throw new Error('The calendar was not saved')
    return saved
  },

  async addAcademicEvent(event) {
    return toAcademicEvent(rowsOrThrow(await supabase().rpc('add_academic_event', { p_event: academicEventToJson(event) })))
  },

  async updateAcademicEvent(eventId, changes) {
    requireUuid(eventId)
    const update = academicEventChangesToRow(changes)
    return toAcademicEvent(found(await supabase().from('academic_events').update(update).eq('id', eventId).select('*').maybeSingle()))
  },

  async deleteAcademicEvent(eventId) {
    requireUuid(eventId)
    found(await supabase().from('academic_events').delete().eq('id', eventId).select('id').maybeSingle())
  },

  async clearAcademicCalendar() {
    const stored = await calendarFile()
    // Its dates go with it (on delete cascade)
    const { error } = await supabase().from('academic_calendars').delete().eq('user_id', await requireUserId())
    if (error) throw error
    await removeFiles('calendars', [stored?.path])
  },

  async getCalendarFileLink() {
    const stored = await calendarFile()
    return stored ? (await signedLinks('calendars', stored.path, stored.fileName)).download : null
  },
}
