import { mockAcademicCalendar } from '@/data/mock/academicCalendar'
import { mockStudent } from '@/data/mock/student'
import { sortEvents } from '@/lib/academicCalendar'
import type { AcademicCalendar, AcademicEvent, ID } from '@/types'
import { mockResponse, nextMockId } from './mockApi'

/**
 * The student's semester calendar (D-037). There is none until the student imports one
 * (/calendar/import) or adds a date by hand.
 * Mock: changes the in-memory data, so it lasts until the page is reloaded. Later: REST requests.
 */
export function getAcademicCalendar(): Promise<AcademicCalendar | null> {
  return mockResponse(mockAcademicCalendar.current)
}

/** An event before it is saved: the service gives it its ID. */
export type NewAcademicEvent = Omit<AcademicEvent, 'id'>

export interface SaveCalendarInput {
  events: NewAcademicEvent[]
  fileName?: string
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

/** Saves a checked calendar, replacing the current one (if any). */
export function saveAcademicCalendar(input: SaveCalendarInput): Promise<AcademicCalendar> {
  const calendar: AcademicCalendar = {
    semester: mockStudent.semester,
    uploadedAt: new Date().toISOString(),
    ...(input.fileName ? { fileName: input.fileName } : {}),
    events: sortEvents(newEventIds(input.events)),
  }
  mockAcademicCalendar.current = calendar
  return mockResponse(calendar)
}

/** Adds one date the student entered. Creates the calendar if there is none yet. */
export function addAcademicEvent(event: NewAcademicEvent): Promise<AcademicEvent> {
  const calendar = (mockAcademicCalendar.current ??= { semester: mockStudent.semester, events: [] })
  const [added] = newEventIds([event], calendar.events)
  calendar.events = sortEvents([...calendar.events, added])
  return mockResponse(added)
}

function findEvent(eventId: ID): AcademicEvent | Error {
  const event = mockAcademicCalendar.current?.events.find((item) => item.id === eventId)
  return event ?? new Error('This date no longer exists. It may have been removed.')
}

/** Changes one date (an uploaded date stays marked as uploaded, with its original text). */
export function updateAcademicEvent(eventId: ID, changes: Omit<NewAcademicEvent, 'source' | 'confidence' | 'originalText'>): Promise<AcademicEvent> {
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
  return mockResponse(event)
}

export function deleteAcademicEvent(eventId: ID): Promise<void> {
  const event = findEvent(eventId)
  if (event instanceof Error) return Promise.reject(event)
  const calendar = mockAcademicCalendar.current!
  calendar.events = calendar.events.filter((item) => item.id !== eventId)
  return mockResponse(undefined)
}

/** Removes the whole calendar (Settings → Semester calendar → Remove). */
export function clearAcademicCalendar(): Promise<void> {
  mockAcademicCalendar.current = null
  return mockResponse(undefined)
}
