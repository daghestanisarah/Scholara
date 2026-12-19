/**
 * The semester calendar, notifications and conversations in Supabase (part 6, D-062), through the
 * services as the app calls them. The calendar is replaced all or nothing; every function runs as the
 * signed-in student (two students); seeded at NOW, the demo student's data equals the mock's.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mockStudent } from '@/data/mock/student'
import { ACADEMIC_EVENT_GONE } from '@/lib/academicCalendar'
import type { NewAcademicEvent } from '@/services/academicCalendarService'
import { supabaseAcademicCalendarService as calendar } from '@/services/supabase/academicCalendarService'
import { supabase } from '@/services/supabase/client'
import { supabaseConversationService as conversations } from '@/services/supabase/conversationService'
import { supabaseCourseService as courses } from '@/services/supabase/courseService'
import { supabaseNotificationService as notifications } from '@/services/supabase/notificationService'
import { supabaseStudentService as students } from '@/services/supabase/studentService'
import { addDays, startOfWeek } from '@/lib/dates'
import { toDateOnly } from '@/lib/academicCalendar'
import type { ChatContext, RelatedItem } from '@/types'
import { DEMO_PASSWORD as SEED_PASSWORD } from '../../scripts/seed/buildSeedSql'
import type { MockSnapshot } from '../../scripts/seed/mockSnapshot'
import { NOW } from '../now'
import { reseed, seedId, snapshotAt } from './support/seed'
import { anonClient, browserEnv, createStudent, deleteStudents, psql, psqlJson, type TestStudent } from './support/stack'

let mock: MockSnapshot
let owner: TestStudent
let other: TestStudent

beforeAll(async () => {
  for (const [name, value] of Object.entries(browserEnv())) vi.stubEnv(name, value)
  mock = await snapshotAt(NOW)
  reseed(NOW)
  ;[owner, other] = await Promise.all([createStudent('Calendar'), createStudent('Other')])
}, 120_000)

afterAll(async () => {
  await supabase().auth.signOut({ scope: 'local' })
  await deleteStudents(owner, other)
  reseed()
  vi.unstubAllEnvs()
})

async function signInAs(email: string, password: string) {
  await supabase().auth.signOut({ scope: 'local' })
  const { error } = await supabase().auth.signInWithPassword({ email, password })
  if (error) throw error
}

const course = (code: string) => courses.createCourse({ code, title: code, instructor: '', credits: 3, color: 'sky', description: '', meetings: [] })
const holiday: NewAcademicEvent = { title: 'Holiday', category: 'holiday', start: '2026-12-25', precision: 'day', source: 'calendar_upload', confidence: 'high', originalText: 'Holiday: 25 December' }

describe('the demo student (seeded at NOW) reads like the mock at NOW', () => {
  beforeAll(() => signInAs(mockStudent.email, SEED_PASSWORD))

  it('no calendar; notifications and conversations with the same values in the same order', async () => {
    expect(await calendar.getAcademicCalendar()).toBeNull()

    const related = (item: RelatedItem | undefined) => (item ? { relatedTo: { ...item, id: seedId(item.id) } } : {})
    expect(await notifications.getNotifications()).toEqual(
      [...mock.notifications]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((item) => ({ ...item, id: seedId(item.id), ...(item.courseId && { courseId: seedId(item.courseId) }), ...related(item.relatedTo) })),
    )

    const context = (value: ChatContext | undefined) =>
      value ? { context: { courseId: seedId(value.courseId), ...(value.materialId && { materialId: seedId(value.materialId) }) } } : {}
    expect(await conversations.getConversations()).toEqual(
      mock.conversations.map((item) => ({
        ...item,
        id: seedId(item.id),
        ...context(item.context),
        messages: item.messages.map((message) => ({ ...message, id: seedId(message.id), ...(message.role === 'user' ? context(message.context) : {}) })),
      })),
    )
  })
})

describe('the semester calendar', () => {
  beforeAll(() => signInAs(owner.email, owner.password))

  it('a new account has none; changing a date that isn’t there says so', async () => {
    expect(await calendar.getAcademicCalendar()).toBeNull()
    await calendar.clearAcademicCalendar() // nothing to remove: no error
    await expect(calendar.deleteAcademicEvent('cal-1')).rejects.toThrow(ACADEMIC_EVENT_GONE)
    await expect(calendar.deleteAcademicEvent(crypto.randomUUID())).rejects.toThrow(ACADEMIC_EVENT_GONE)
  })

  it('the first date added by hand makes the calendar', async () => {
    const added = await calendar.addAcademicEvent({ title: 'Trip', category: 'other', start: '2026-12-20', precision: 'day', source: 'student', note: 'Bring a hat' })
    const saved = await calendar.getAcademicCalendar()
    expect(saved).toEqual({ semester: '', editedAt: expect.any(String), events: [added] }) // not uploaded: no time, no file
    expect(added).toEqual({ id: expect.any(String), title: 'Trip', category: 'other', start: '2026-12-20', precision: 'day', source: 'student', note: 'Bring a hat' })
  })

  it('an import replaces it, sorted, with everything the student checked', async () => {
    const { id: courseId } = await course('CS101')
    const finals: NewAcademicEvent = { title: 'Finals', category: 'final_period', start: '2027-01-01', end: '2027-01-31', precision: 'month', source: 'calendar_upload', confidence: 'medium', originalText: 'Finals: January' }
    const demo: NewAcademicEvent = { title: 'Demo', category: 'other', start: '2026-12-28', precision: 'day', source: 'student', courseId }
    const saved = await calendar.saveAcademicCalendar({ events: [finals, demo, holiday], fileName: 'fall.ics' })
    expect(saved.events.map(({ id: _id, ...event }) => event)).toEqual([holiday, demo, finals])
    expect(saved).toMatchObject({ fileName: 'fall.ics', uploadedAt: expect.any(String) })
    expect(await calendar.getAcademicCalendar()).toEqual(saved)
  })

  it('all or nothing: a refused date leaves the old calendar as it was', async () => {
    const before = await calendar.getAcademicCalendar()
    const { data: theirs } = await other.db.from('courses').insert({ code: 'CS900', title: 'Theirs' }).select('id').single()
    for (const bad of [
      { ...holiday, title: ' ' },
      { ...holiday, end: '2026-12-01' },
      { ...holiday, courseId: theirs!.id as string }, // another student's course
    ]) {
      await expect(calendar.saveAcademicCalendar({ events: [{ ...holiday, title: 'New' }, bad] })).rejects.toBeDefined()
    }
    expect(await calendar.getAcademicCalendar()).toEqual(before)
  })

  it('an edited date is checked by the student; empty optional fields are cleared', async () => {
    const [first] = (await calendar.getAcademicCalendar())!.events
    const edited = await calendar.updateAcademicEvent(first.id, { title: 'Long holiday', category: 'holiday', start: '2026-12-25', end: '2026-12-26', precision: 'range' })
    expect(edited).toEqual({ id: first.id, title: 'Long holiday', category: 'holiday', start: '2026-12-25', end: '2026-12-26', precision: 'range', source: 'calendar_upload', originalText: 'Holiday: 25 December' })
    expect(await calendar.updateAcademicEvent(first.id, { title: 'Holiday', category: 'holiday', start: '2026-12-25', precision: 'day' })).not.toHaveProperty('end')
  })

  it('the calendar’s start of classes sets the current week', async () => {
    expect((await students.getCurrentStudent()).currentWeek).toBe(1)
    const start = toDateOnly(addDays(startOfWeek(new Date()), -14))
    const added = await calendar.addAcademicEvent({ title: 'Classes start', category: 'classes_start', start, precision: 'day', source: 'student' })
    expect((await students.getCurrentStudent()).currentWeek).toBe(3)
    await calendar.deleteAcademicEvent(added.id)
    expect((await students.getCurrentStudent()).currentWeek).toBe(1)
  })

  it('two students: the functions only reach the caller’s calendar; signed out they are refused', async () => {
    const mine = await calendar.getAcademicCalendar()
    const event = { title: 'Theirs', category: 'other', start_date: '2026-12-30', date_precision: 'day', source: 'student' }
    // A forged owner in the JSON is ignored
    const saved = await other.db.rpc('save_academic_calendar', { p_events: [{ ...event, user_id: owner.id, id: mine!.events[0].id }] })
    expect(saved.error).toBeNull()
    expect((await other.db.rpc('add_academic_event', { p_event: { ...event, user_id: owner.id } })).data).toMatchObject({ user_id: other.id })
    expect(psqlJson(`select count(*) from public.academic_events where user_id = '${other.id}'`)).toBe(2)
    expect(await calendar.getAcademicCalendar()).toEqual(mine)

    const signedOut = anonClient()
    expect((await signedOut.rpc('save_academic_calendar', { p_events: [] })).error?.code).toBe('42501')
    expect((await signedOut.rpc('add_academic_event', { p_event: event })).error?.code).toBe('42501')
  })

  it('a deleted course takes its own dates along; removing the calendar removes every date', async () => {
    const before = (await calendar.getAcademicCalendar())!.events.length
    const cs101 = (await courses.getCourses()).find((item) => item.code === 'CS101')!
    await courses.deleteCourse(cs101.id)
    expect((await calendar.getAcademicCalendar())!.events).toHaveLength(before - 1)
    await calendar.clearAcademicCalendar()
    expect(await calendar.getAcademicCalendar()).toBeNull()
    expect(psqlJson(`select count(*) from public.academic_events where user_id = '${owner.id}'`)).toBe(0)
  })
})

describe('the semester dates form (D-070)', () => {
  beforeAll(() => signInAs(owner.email, owner.password))
  afterAll(() => calendar.clearAcademicCalendar())

  const start: NewAcademicEvent = { title: 'Semester starts', category: 'semester_start', start: '2027-02-01', precision: 'day', source: 'student' }

  it('dates typed in make a calendar that wasn’t uploaded, and rename the profile’s semester in the same step', async () => {
    const saved = await calendar.saveAcademicCalendar({ events: [start], semester: ' Spring 2027 ', keepUpload: true })
    expect(saved).toEqual({ semester: 'Spring 2027', editedAt: expect.any(String), events: [{ ...start, id: expect.any(String) }] }) // no time, no file
    expect((await students.getCurrentStudent()).semester).toBe('Spring 2027')
    expect(psqlJson(`select to_json(semester) from public.profiles where user_id = '${other.id}'`)).toBe('') // nobody else's
  })

  it('saved over an import, they keep the upload’s time and file', async () => {
    const imported = await calendar.saveAcademicCalendar({ events: [holiday], fileName: 'spring.pdf' })
    const saved = await calendar.saveAcademicCalendar({ events: [start, holiday], semester: 'Spring 2027', keepUpload: true })
    expect(saved).toMatchObject({ uploadedAt: imported.uploadedAt, fileName: 'spring.pdf' })
    expect(saved.events).toHaveLength(2)
  })

  it('edited_at: set by every change by hand and the dates form, cleared by an import, not by a course’s cascade', async () => {
    const editedAt = (id = owner.id) => psqlJson<string | null>(`select to_json(edited_at) from public.academic_calendars where user_id = '${id}'`)
    const theirs = editedAt(other.id)
    const { id: courseId } = await course('CS777')
    const imported = await calendar.saveAcademicCalendar({ events: [start, { ...holiday, courseId }], fileName: 'spring.pdf' })
    expect(imported.editedAt).toBeUndefined()
    expect(editedAt()).toBeNull()

    await courses.deleteCourse(courseId) // takes its date along: not an edit
    expect(editedAt()).toBeNull()

    const [first] = (await calendar.getAcademicCalendar())!.events
    await calendar.updateAcademicEvent(first.id, { title: 'Start', category: 'semester_start', start: '2027-02-01', precision: 'day' })
    const afterUpdate = editedAt()
    expect(afterUpdate).not.toBeNull()

    for (const step of [
      () => calendar.addAcademicEvent({ ...holiday, title: 'Added' }),
      async () => calendar.deleteAcademicEvent((await calendar.getAcademicCalendar())!.events.find((item) => item.title === 'Added')!.id),
    ]) {
      psql(`update public.academic_calendars set edited_at = null where user_id = '${owner.id}'`)
      await step()
      expect(editedAt()).not.toBeNull()
    }

    await calendar.saveAcademicCalendar({ events: [start], fileName: 'spring.pdf' })
    expect(editedAt()).toBeNull()
    const typedIn = await calendar.saveAcademicCalendar({ events: [start], keepUpload: true })
    expect(typedIn).toMatchObject({ fileName: 'spring.pdf', editedAt: expect.any(String) })
    expect(editedAt(other.id)).toBe(theirs) // only the caller's calendar
  })

  it('all or nothing: a semester name that is empty or too long changes neither the calendar nor the profile', async () => {
    const before = await calendar.getAcademicCalendar()
    for (const semester of [' ', 'x'.repeat(31)]) {
      await expect(calendar.saveAcademicCalendar({ events: [], semester, keepUpload: true })).rejects.toMatchObject({ code: '22023' })
    }
    await expect(calendar.saveAcademicCalendar({ events: [{ ...start, end: '2027-01-01' }], semester: 'Renamed', keepUpload: true })).rejects.toBeDefined()
    expect(await calendar.getAcademicCalendar()).toEqual(before)
    expect((await students.getCurrentStudent()).semester).toBe('Spring 2027')
  })
})

describe('notifications', () => {
  beforeAll(async () => {
    await signInAs(owner.email, owner.password)
    const rows = ['First', 'Second'].map((title) => ({ type: 'study_tip', title }))
    expect((await owner.db.from('notifications').insert(rows)).error).toBeNull()
    expect((await other.db.from('notifications').insert({ type: 'study_tip', title: 'Theirs' })).error).toBeNull()
  })

  it('read, unread and all read are saved, for this student only', async () => {
    const [first] = await notifications.getNotifications()
    expect((await notifications.markNotificationRead(first.id)).read).toBe(true)
    expect((await notifications.markNotificationUnread(first.id)).read).toBe(false)
    await notifications.markAllNotificationsRead()
    expect((await notifications.getNotifications()).map((item) => item.read)).toEqual([true, true])

    const theirs = await other.db.from('notifications').select('id, read').single()
    expect(theirs.data?.read).toBe(false)
    await expect(notifications.markNotificationRead(theirs.data!.id as string)).rejects.toThrow('not found')
    await expect(notifications.markNotificationRead('notif-01')).rejects.toThrow('not found')
  })
})

describe('conversations', () => {
  beforeAll(() => signInAs(owner.email, owner.password))

  it('a chat is saved message by message, renamed, given a context, and deleted', async () => {
    const { id: courseId } = await course('CS102')
    const older = await conversations.createConversation({ title: 'Older' })
    const created = await conversations.createConversation({ title: 'x'.repeat(100), context: { courseId } })
    expect(created).toMatchObject({ title: 'x'.repeat(80), context: { courseId }, messages: [] })

    const question = await conversations.addMessage(created.id, { role: 'user', content: 'What is a loop?', action: 'explain', style: 'exam', context: { courseId } })
    const answer = await conversations.addMessage(created.id, { role: 'assistant', content: 'Demo', source: 'demo' })
    expect((await conversations.renameConversation(created.id, '  Loops ')).messages).toEqual([question, answer])
    await expect(conversations.renameConversation(created.id, '  ')).rejects.toThrow('needs a title')

    const [latest, ...rest] = await conversations.getConversations()
    expect(latest).toMatchObject({ id: created.id, title: 'Loops', messages: [question, answer], updatedAt: answer.createdAt })
    expect(rest.map((item) => item.id)).toEqual([older.id])

    expect(await conversations.setConversationContext(created.id, null)).not.toHaveProperty('context')
    await conversations.setConversationContext(older.id, { courseId })
    await courses.deleteCourse(courseId)
    const after = await conversations.getConversations()
    expect(after).toHaveLength(2) // the chats stay, without the course
    for (const item of after) expect(item).not.toHaveProperty('context')

    await conversations.deleteConversation(created.id)
    await expect(conversations.deleteConversation(created.id)).rejects.toThrow('not found')
    await expect(conversations.addMessage(created.id, { role: 'assistant', content: 'Late', source: 'demo' })).rejects.toThrow('not found')
    expect(psqlJson(`select count(*) from public.messages where user_id = '${owner.id}'`)).toBe(0)
  })

  it('another student can’t write into a conversation', async () => {
    const [mine] = await conversations.getConversations()
    const planted = await other.db.from('messages').insert({ conversation_id: mine.id, role: 'user', content: 'Hi', action: 'chat', style: 'simple' })
    expect(planted.error?.code).toBe('23503')
    expect((await other.db.from('conversations').select('id')).data).toEqual([])
  })
})
