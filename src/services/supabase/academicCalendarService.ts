/**
 * The semester calendar in Supabase (part 6, D-062): one `academic_calendars` row per student and its
 * `academic_events`. Replacing a calendar and adding the first date are one database function each,
 * so a failure never leaves half a calendar.
 */
import { ACADEMIC_EVENT_GONE, sortEvents } from '@/lib/academicCalendar'
import type { AcademicCalendarService } from '@/services/academicCalendarService'
import type { AcademicCalendar, ID } from '@/types'
import { isUuid, requireUserId, rowsOrThrow, supabase } from './client'
import { academicEventChangesToRow, academicEventToJson, toAcademicCalendar, toAcademicEvent } from './rows'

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

function requireUuid(eventId: ID) {
  if (!isUuid(eventId)) throw new Error(ACADEMIC_EVENT_GONE)
}

export const supabaseAcademicCalendarService: AcademicCalendarService = {
  getAcademicCalendar: readCalendar,

  async saveAcademicCalendar({ events, fileName, semester, keepUpload }) {
    const { error } = await supabase().rpc('save_academic_calendar', {
      p_events: events.map(academicEventToJson),
      ...(fileName ? { p_file_name: fileName } : {}),
      ...(semester !== undefined ? { p_semester: semester } : {}),
      ...(keepUpload ? { p_keep_upload: true } : {}),
    })
    if (error) throw error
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
    // Its dates go with it (on delete cascade)
    const { error } = await supabase().from('academic_calendars').delete().eq('user_id', await requireUserId())
    if (error) throw error
  },
}
