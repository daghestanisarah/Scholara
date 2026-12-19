/** The mock calendar service: an import is an upload; dates typed in (D-070) keep the upload and rename the semester. */
import { afterEach, describe, expect, it } from 'vitest'
import { mockAcademicCalendar } from '@/data/mock/academicCalendar'
import { mockStudent } from '@/data/mock/student'
import {
  addAcademicEvent,
  deleteAcademicEvent,
  getAcademicCalendar,
  saveAcademicCalendar,
  updateAcademicEvent,
  type NewAcademicEvent,
} from '@/services/academicCalendarService'
import { NOW } from '../../now'

const start: NewAcademicEvent = { title: 'Semester starts', category: 'semester_start', start: '2027-02-01', precision: 'day', source: 'student' }
const semester = mockStudent.semester

afterEach(() => {
  mockAcademicCalendar.current = null
  mockStudent.semester = semester
})

describe('saveAcademicCalendar (mock)', () => {
  it('an import is uploaded now, with its file, under the profile’s semester', async () => {
    const saved = await saveAcademicCalendar({ events: [start], fileName: 'spring.pdf' })
    expect(saved).toMatchObject({ semester: 'Fall 2026', uploadedAt: NOW.toISOString(), fileName: 'spring.pdf' })
  })

  it('dates typed in make a calendar without an upload and rename the semester', async () => {
    const saved = await saveAcademicCalendar({ events: [start], semester: ' Spring 2027 ', keepUpload: true })
    expect(saved).toEqual({ semester: 'Spring 2027', editedAt: NOW.toISOString(), events: [{ ...start, id: expect.any(String) }] })
    expect(mockStudent.semester).toBe('Spring 2027')
  })

  it('typed in over an import, they keep its time and file', async () => {
    const imported = await saveAcademicCalendar({ events: [start], fileName: 'spring.pdf' })
    const saved = await saveAcademicCalendar({ events: [start], keepUpload: true })
    expect(saved).toMatchObject({ semester: 'Fall 2026', uploadedAt: imported.uploadedAt, fileName: 'spring.pdf' })
  })

  it('every change by hand marks the calendar edited; an import clears it', async () => {
    const imported = await saveAcademicCalendar({ events: [start], fileName: 'spring.pdf' })
    expect(imported.editedAt).toBeUndefined()
    const [first] = imported.events
    await updateAcademicEvent(first.id, { title: 'Start', category: 'semester_start', start: '2027-02-01', precision: 'day' })
    expect((await getAcademicCalendar())!.editedAt).toBe(NOW.toISOString())
    expect((await saveAcademicCalendar({ events: [start] })).editedAt).toBeUndefined()
    const added = await addAcademicEvent({ ...start, title: 'Again' })
    expect((await getAcademicCalendar())!.editedAt).toBe(NOW.toISOString())
    await saveAcademicCalendar({ events: [start] })
    await deleteAcademicEvent((await getAcademicCalendar())!.events[0].id)
    expect((await getAcademicCalendar())!.editedAt).toBe(NOW.toISOString())
    expect(added.id).toBeDefined()
    expect((await saveAcademicCalendar({ events: [start], keepUpload: true })).editedAt).toBe(NOW.toISOString())
  })
})
