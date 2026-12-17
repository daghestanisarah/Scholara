import { addDays, startOfWeek } from '@/lib/dates'
import { buildSampleCalendar } from '@/lib/sampleCalendar'
import type { AcademicCalendar, ExtractedAcademicEvent } from '@/types'
import { mockExams } from './exams'
import { mockStudent } from './student'

/**
 * The student's saved academic calendar. The app starts WITHOUT one (D-037): the student uploads
 * it on /calendar/import. Mock: in memory, so it lasts until the page is reloaded.
 */
export const mockAcademicCalendar: { current: AcademicCalendar | null } = { current: null }

/** The sample calendar (lib/sampleCalendar) as the demo student gets it: week 11 now, their exams. */
export function sampleCalendarEvents(now = new Date()): ExtractedAcademicEvent[] {
  return buildSampleCalendar({ now, weekOne: addDays(startOfWeek(now), -(mockStudent.currentWeek - 1) * 7), exams: mockExams })
}
