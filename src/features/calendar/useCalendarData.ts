import { useCallback, useEffect, useState } from 'react'
import { refreshCurrentStudent } from '@/hooks/useCurrentStudent'
import { sortEvents } from '@/lib/academicCalendar'
import {
  addAcademicEvent,
  deleteAcademicEvent,
  getAcademicCalendar,
  updateAcademicEvent,
  type NewAcademicEvent,
} from '@/services/academicCalendarService'
import { getCourses } from '@/services/courseService'
import { getCurrentStudent } from '@/services/studentService'
import type { AcademicCalendar, AcademicEvent, Course, ID } from '@/types'

export interface CalendarData {
  /** null = the student hasn't imported or added any dates yet. */
  calendar: AcademicCalendar | null
  courses: Course[]
  /** For teaching week numbers when the calendar has no "classes start" date. */
  currentWeek: number
  semester: string
}

export type EventChanges = Parameters<typeof updateAcademicEvent>[1]

/**
 * Loads the Semester calendar's data through the service layer and exposes its write actions.
 * Every action saves first and then shows the saved record; if saving fails, the error is thrown
 * for the dialog to show and nothing on screen changes.
 */
export function useCalendarData() {
  const [data, setData] = useState<CalendarData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([getAcademicCalendar(), getCourses(), getCurrentStudent()])
      .then(([calendar, courses, student]) => {
        if (active) setData({ calendar, courses, currentWeek: student.currentWeek, semester: student.semester })
      })
      .catch(() => {
        if (active) setError('Your semester calendar could not be loaded. Please try again.')
      })
    return () => {
      active = false
    }
  }, [])

  const setEvents = useCallback((update: (events: AcademicEvent[]) => AcademicEvent[]) => {
    setData(
      (current) =>
        current && {
          ...current,
          calendar: {
            ...(current.calendar ?? { semester: current.semester, events: [] }),
            events: sortEvents(update(current.calendar?.events ?? [])),
          },
        },
    )
  }, [])

  const addEvent = useCallback(
    async (event: NewAcademicEvent) => {
      const saved = await addAcademicEvent(event)
      refreshCurrentStudent()
      setEvents((events) => [...events, saved])
      return saved
    },
    [setEvents],
  )

  const editEvent = useCallback(
    async (eventId: ID, changes: EventChanges) => {
      const saved = await updateAcademicEvent(eventId, changes)
      refreshCurrentStudent()
      setEvents((events) => events.map((event) => (event.id === saved.id ? saved : event)))
      return saved
    },
    [setEvents],
  )

  const removeEvent = useCallback(
    async (eventId: ID) => {
      await deleteAcademicEvent(eventId)
      refreshCurrentStudent()
      setEvents((events) => events.filter((event) => event.id !== eventId))
    },
    [setEvents],
  )

  return { data, error, addEvent, editEvent, removeEvent }
}
