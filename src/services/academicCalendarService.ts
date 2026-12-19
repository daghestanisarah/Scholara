import { mockAcademicCalendar } from '@/data/mock/academicCalendar'
import { mockStudent } from '@/data/mock/student'
import { ACADEMIC_EVENT_GONE, sortEvents } from '@/lib/academicCalendar'
import type { AcademicCalendar, AcademicEvent, ID } from '@/types'
import { announceWrites } from './dataChanges'
import { IS_SUPABASE } from './dataSource'
import { mockResponse, nextMockId } from './mockApi'
import { supabaseAcademicCalendarService } from './supabase/academicCalendarService'

/** An event before it is saved: the service gives it its ID. */
export type NewAcademicEvent = Omit<AcademicEvent, 'id'>

/** What the student can change on a date (where it came from stays). */
export type AcademicEventChanges = Omit<NewAcademicEvent, 'source' | 'confidence' | 'originalText'>

export interface SaveCalendarInput {
  events: NewAcademicEvent[]
  /** The imported file's name. */
  fileName?: string
  /** The imported file itself: stored with the calendar in supabase mode (D-071); the mock only keeps its name. */
  file?: File
  /** The semester's name ("Enter your semester dates", D-070): saved to the profile too. Absent: the profile's stays. */
  semester?: string
  /**
   * Dates typed in by hand (D-070): not an upload, so the calendar keeps the time and file name of
   * the upload it came from (none for a new calendar) instead of "uploaded just now".
   */
  keepUpload?: boolean
}

/**
 * The student's semester calendar (D-037); each data source implements it (D-053, part 6: D-062).
 * There is none until the student imports one (/calendar/import) or adds a date by hand.
 */
export interface AcademicCalendarService {
  getAcademicCalendar(): Promise<AcademicCalendar | null>
  /** Saves a checked calendar, replacing the current one (if any). */
  saveAcademicCalendar(input: SaveCalendarInput): Promise<AcademicCalendar>
  /** Adds one date the student entered. Creates the calendar if there is none yet. */
  addAcademicEvent(event: NewAcademicEvent): Promise<AcademicEvent>
  /** Changes one date (an uploaded date stays marked as uploaded, with its original text). */
  updateAcademicEvent(eventId: ID, changes: AcademicEventChanges): Promise<AcademicEvent>
  deleteAcademicEvent(eventId: ID): Promise<void>
  /** Removes the whole calendar (Settings → Semester calendar → Remove), and its stored file. */
  clearAcademicCalendar(): Promise<void>
  /** A signed link to download the imported file (D-071), or null when none is stored (mock: never). */
  getCalendarFileLink(): Promise<string | null>
}

function newEventIds(events: NewAcademicEvent[], existing: AcademicEvent[] = []): AcademicEvent[] {
  const result: AcademicEvent[] = [...existing]
  const added: AcademicEvent[] = []
  for (const event of events) {
    const withId: AcademicEvent = { ...event, id: nextMockId('cal', result.map((item) => item.id)) }
    result.push(withId)
    added.push(withId)
  }
  return added
}

function findEvent(eventId: ID): AcademicEvent | Error {
  const event = mockAcademicCalendar.current?.events.find((item) => item.id === eventId)
  return event ?? new Error(ACADEMIC_EVENT_GONE)
}

/** Mock: changes the in-memory data, so it lasts until the page is reloaded. */
const mockAcademicCalendarService: AcademicCalendarService = {
  getAcademicCalendar() {
    return mockResponse(mockAcademicCalendar.current)
  },

  saveAcademicCalendar(input) {
    if (input.semester !== undefined) mockStudent.semester = input.semester.trim()
    const previous = mockAcademicCalendar.current
    const upload = input.keepUpload
      ? { uploadedAt: previous?.uploadedAt, fileName: previous?.fileName }
      : { uploadedAt: new Date().toISOString(), fileName: input.fileName }
    const calendar: AcademicCalendar = {
      semester: mockStudent.semester,
      ...(upload.uploadedAt ? { uploadedAt: upload.uploadedAt } : {}),
      ...(upload.fileName ? { fileName: upload.fileName } : {}),
      // Typed in by hand is an edit; an import isn't
      ...(input.keepUpload ? { editedAt: new Date().toISOString() } : {}),
      events: sortEvents(newEventIds(input.events)),
    }
    mockAcademicCalendar.current = calendar
    return mockResponse(calendar)
  },

  addAcademicEvent(event) {
    const calendar = (mockAcademicCalendar.current ??= { semester: mockStudent.semester, events: [] })
    const [added] = newEventIds([event], calendar.events)
    calendar.events = sortEvents([...calendar.events, added])
    calendar.editedAt = new Date().toISOString()
    return mockResponse(added)
  },

  updateAcademicEvent(eventId, changes) {
    const event = findEvent(eventId)
    if (event instanceof Error) return Promise.reject(event)
    const { end, courseId, note, ...rest } = changes
    Object.assign(event, rest)
    // Optional fields left empty are removed, not kept from before
    const optional: Pick<AcademicEvent, 'end' | 'courseId' | 'note'> = { end, courseId, note }
    for (const key of ['end', 'courseId', 'note'] as const) {
      if (optional[key]) event[key] = optional[key]
      else delete event[key]
    }
    delete event.confidence // checked by the student now
    const calendar = mockAcademicCalendar.current!
    calendar.events = sortEvents(calendar.events)
    calendar.editedAt = new Date().toISOString()
    return mockResponse(event)
  },

  deleteAcademicEvent(eventId) {
    const event = findEvent(eventId)
    if (event instanceof Error) return Promise.reject(event)
    const calendar = mockAcademicCalendar.current!
    calendar.events = calendar.events.filter((item) => item.id !== eventId)
    calendar.editedAt = new Date().toISOString()
    return mockResponse(undefined)
  },

  clearAcademicCalendar() {
    mockAcademicCalendar.current = null
    return mockResponse(undefined)
  },

  getCalendarFileLink() {
    return mockResponse(null)
  },
}

export const {
  getAcademicCalendar,
  saveAcademicCalendar,
  addAcademicEvent,
  updateAcademicEvent,
  deleteAcademicEvent,
  clearAcademicCalendar,
  getCalendarFileLink,
}: AcademicCalendarService = announceWrites(IS_SUPABASE ? supabaseAcademicCalendarService : mockAcademicCalendarService, [
  'saveAcademicCalendar',
  'addAcademicEvent',
  'updateAcademicEvent',
  'deleteAcademicEvent',
  'clearAcademicCalendar',
])
