/**
 * The database's rules beyond ownership: D-030 (items from Moodle and graded work are read-only, except
 * the student's planning fields), the course-delete cascade (D-055), cleared links (D-056), session
 * status from completion only (D-054) and conversation activity.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { toStudySession, type StudySessionRow } from '@/services/supabase/rows'
import { NOW } from '../now'
import { adminClient, createStudent, deleteStudents, psql, type TestStudent } from './support/stack'

const DAY = 86_400_000
const at = (offsetMs: number) => new Date(NOW.getTime() + offsetMs).toISOString()

let student: TestStudent

async function insert(table: string, row: Record<string, unknown>, db = student.db): Promise<Record<string, unknown>> {
  const { data, error } = await db.from(table).insert(row).select().single()
  if (error) throw new Error(`${table}: ${error.message}`)
  return data as Record<string, unknown>
}

/** A row the Moodle sync (or the university) would write: the service role, in the student's name. */
const synced = (table: string, row: Record<string, unknown>) => insert(table, { ...row, user_id: student.id }, adminClient())

beforeAll(async () => {
  student = await createStudent('Rules')
})

afterAll(async () => {
  await deleteStudents(student)
})

describe('D-030: items from Moodle', () => {
  let course: Record<string, unknown>
  let assignment: Record<string, unknown>
  let project: Record<string, unknown>
  let milestone: Record<string, unknown>
  let exam: Record<string, unknown>
  let material: Record<string, unknown>

  beforeAll(async () => {
    course = await synced('courses', { code: 'MD100', title: 'From Moodle', moodle_course_id: 'mdl-1' })
    assignment = await synced('assignments', { course_id: course.id, source: 'moodle', title: 'Synced lab', type: 'lab', due_date: at(3 * DAY) })
    project = await synced('projects', { course_id: course.id, source: 'moodle', title: 'Synced project', due_date: at(20 * DAY) })
    milestone = await synced('project_milestones', { project_id: project.id, title: 'Proposal', due_date: at(5 * DAY) })
    exam = await synced('exams', { course_id: course.id, source: 'moodle', title: 'Midterm', type: 'midterm', starts_at: at(10 * DAY), duration_minutes: 90 })
    material = await synced('materials', { course_id: course.id, source: 'moodle', kind: 'file', title: 'Slides', type: 'slides', file_name: 's.pdf', file_type: 'pdf', file_size_kb: 900 })
  })

  const refused = async (promise: PromiseLike<{ error: { code?: string } | null }>) => expect((await promise).error?.code).toBe('42501')
  const allowed = async (promise: PromiseLike<{ error: unknown }>) => expect((await promise).error).toBeNull()

  it('lets the student change only a course’s colour (meetings stay editable), never delete it', async () => {
    await allowed(student.db.from('courses').update({ color: 'rose' }).eq('id', course.id))
    await refused(student.db.from('courses').update({ title: 'Renamed' }).eq('id', course.id))
    await refused(student.db.from('courses').delete().eq('id', course.id))
    await allowed(student.db.from('class_meetings').insert({ course_id: course.id, day: 'sunday', start_time: '09:00', end_time: '10:00', type: 'lab' }))
  })

  it('lets the student set an assignment’s or project’s status, nothing else', async () => {
    await allowed(student.db.from('assignments').update({ status: 'submitted', submitted_at: NOW.toISOString() }).eq('id', assignment.id))
    await refused(student.db.from('assignments').update({ title: 'Renamed' }).eq('id', assignment.id))
    await refused(student.db.from('assignments').delete().eq('id', assignment.id))
    await allowed(student.db.from('projects').update({ status: 'in_progress' }).eq('id', project.id))
    await refused(student.db.from('projects').update({ due_date: at(30 * DAY) }).eq('id', project.id))
    await refused(student.db.from('project_milestones').update({ completed: true }).eq('id', milestone.id))
    await refused(student.db.from('project_milestones').insert({ project_id: project.id, title: 'Extra', due_date: at(6 * DAY) }))
  })

  it('lets the student set an exam’s coverage and a material’s study plan and estimate, nothing else', async () => {
    await allowed(student.db.from('exams').update({ coverage_from_week: 1, coverage_to_week: 7 }).eq('id', exam.id))
    await refused(student.db.from('exams').update({ location: 'Hall B' }).eq('id', exam.id))
    await allowed(
      student.db.from('materials')
        .update({ study_plan: { addedAt: NOW.toISOString() }, estimate_override: { estimatedMinutes: 90, editedAt: NOW.toISOString() } })
        .eq('id', material.id),
    )
    await refused(student.db.from('materials').update({ title: 'Renamed' }).eq('id', material.id))
    await refused(student.db.from('materials').delete().eq('id', material.id))
  })

  it('refuses rows that claim to come from Moodle, and grades from the student', async () => {
    await refused(student.db.from('courses').insert({ code: 'FAKE1', title: 'Fake', moodle_course_id: 'mdl-2' }))
    await refused(student.db.from('assignments').insert({ course_id: course.id, source: 'moodle', title: 'Fake', type: 'lab', due_date: at(DAY) }))
    await refused(student.db.from('assignments').update({ grade: 100 }).eq('id', assignment.id))
    await refused(student.db.from('assignments').update({ status: 'graded' }).eq('id', assignment.id))
  })
})

describe('D-030: graded work', () => {
  it('can’t be changed or deleted by the student', async () => {
    const course = await insert('courses', { code: 'GR100', title: 'Graded course' })
    const graded = await synced('assignments', { course_id: course.id, title: 'Marked homework', type: 'homework', due_date: at(-5 * DAY), status: 'graded', grade: 91 })
    expect((await student.db.from('assignments').update({ status: 'in_progress' }).eq('id', graded.id)).error?.code).toBe('42501')
    expect((await student.db.from('assignments').delete().eq('id', graded.id)).error?.code).toBe('42501')
    const exam = await synced('exams', { course_id: course.id, title: 'Quiz', type: 'quiz', starts_at: at(-3 * DAY), duration_minutes: 20, grade: 8, max_grade: 10 })
    expect((await student.db.from('exams').update({ coverage_from_week: 2 }).eq('id', exam.id)).error).toBeNull()
    expect((await student.db.from('exams').update({ title: 'Renamed' }).eq('id', exam.id)).error?.code).toBe('42501')
  })
})

describe('deleting', () => {
  it('a course the student added deletes everything in it, graded work included (D-055)', async () => {
    const course = await insert('courses', { code: 'DEL100', title: 'To delete' })
    const id = course.id as string
    await insert('class_meetings', { course_id: id, day: 'monday', start_time: '08:00', end_time: '09:00', type: 'lecture' })
    const assignment = await insert('assignments', { course_id: id, title: 'Homework', type: 'homework', due_date: at(DAY) })
    await synced('assignments', { course_id: id, title: 'Marked', type: 'quiz', due_date: at(-DAY), status: 'graded', grade: 5 })
    const project = await insert('projects', { course_id: id, title: 'Project', due_date: at(9 * DAY) })
    await insert('project_milestones', { project_id: project.id, title: 'Draft', due_date: at(4 * DAY) })
    await insert('exams', { course_id: id, title: 'Final', type: 'final', starts_at: at(30 * DAY), duration_minutes: 120 })
    const material = await insert('materials', { course_id: id, kind: 'link', title: 'Link', type: 'reading', url: 'https://example.com' })
    await insert('study_tasks', { course_id: id, title: 'Task' })
    await insert('study_sessions', { course_id: id, title: 'Work', type: 'assignment_work', starts_at: at(DAY), ends_at: at(DAY + 3_600_000), assignment_id: assignment.id })
    await insert('study_progress', { course_id: id, weekly_goal_hours: 4 })
    await insert('notifications', { type: 'deadline_reminder', title: 'Due', course_id: id, assignment_id: assignment.id })
    await insert('academic_calendars', { semester: 'Fall' })
    await insert('academic_events', { title: 'Lab day', category: 'other', start_date: '2027-01-05', course_id: id })
    const conversation = await insert('conversations', { title: 'About the course', context_course_id: id, context_material_id: material.id })

    const deleted = await student.db.from('courses').delete().eq('id', id).select()
    expect(deleted.error).toBeNull()
    expect(deleted.data).toHaveLength(1)

    const left = psql(`select json_build_object(
      'meetings', (select count(*) from class_meetings where course_id = '${id}'),
      'assignments', (select count(*) from assignments where course_id = '${id}'),
      'projects', (select count(*) from projects where course_id = '${id}'),
      'milestones', (select count(*) from project_milestones where project_id = '${project.id}'),
      'exams', (select count(*) from exams where course_id = '${id}'),
      'materials', (select count(*) from materials where course_id = '${id}'),
      'tasks', (select count(*) from study_tasks where course_id = '${id}'),
      'sessions', (select count(*) from study_sessions where course_id = '${id}'),
      'progress', (select count(*) from study_progress where course_id = '${id}'),
      'notifications', (select count(*) from notifications where course_id = '${id}'),
      'events', (select count(*) from academic_events where course_id = '${id}'))`)
    expect(Object.values(JSON.parse(left) as Record<string, number>)).toEqual(Array(11).fill(0))

    // The conversation stays, without its context
    const chat = await student.db.from('conversations').select('context_course_id, context_material_id').eq('id', conversation.id).single()
    expect(chat.data).toEqual({ context_course_id: null, context_material_id: null })
  })

  it('an item only clears the links that point at it (D-056)', async () => {
    const course = await insert('courses', { code: 'LNK100', title: 'Links' })
    const assignment = await insert('assignments', { course_id: course.id, title: 'Homework', type: 'homework', due_date: at(DAY) })
    const session = await insert('study_sessions', { course_id: course.id, title: 'Work', type: 'assignment_work', starts_at: at(DAY), ends_at: at(DAY + 3_600_000), assignment_id: assignment.id })
    const notification = await insert('notifications', { type: 'deadline_reminder', title: 'Due', course_id: course.id, assignment_id: assignment.id })

    expect((await student.db.from('assignments').delete().eq('id', assignment.id)).error).toBeNull()
    const kept = await student.db.from('study_sessions').select('assignment_id, title').eq('id', session.id).single()
    expect(kept.data).toEqual({ assignment_id: null, title: 'Work' })
    const note = await student.db.from('notifications').select('assignment_id, course_id').eq('id', notification.id).single()
    expect(note.data).toEqual({ assignment_id: null, course_id: course.id })
  })

  it('a session links to one item at most', async () => {
    const course = await insert('courses', { code: 'ONE100', title: 'One link' })
    const assignment = await insert('assignments', { course_id: course.id, title: 'A', type: 'homework', due_date: at(DAY) })
    const exam = await insert('exams', { course_id: course.id, title: 'E', type: 'quiz', starts_at: at(DAY), duration_minutes: 10 })
    const both = await student.db.from('study_sessions').insert({
      course_id: course.id, title: 'Both', type: 'other', starts_at: at(DAY), ends_at: at(DAY + 60_000), assignment_id: assignment.id, exam_id: exam.id,
    })
    expect(both.error?.code).toBe('23514')
  })
})

describe('study session status (D-054)', () => {
  it('stores only completion: a past session without it is missed, a future one planned', async () => {
    const course = await insert('courses', { code: 'ST100', title: 'Status' })
    const past = await insert('study_sessions', { course_id: course.id, title: 'Past', type: 'reading', starts_at: at(-DAY - 3_600_000), ends_at: at(-DAY) })
    const future = await insert('study_sessions', { course_id: course.id, title: 'Future', type: 'reading', starts_at: at(DAY), ends_at: at(DAY + 3_600_000) })
    const done = await insert('study_sessions', {
      course_id: course.id, title: 'Done', type: 'reading', starts_at: at(-2 * DAY - 3_600_000), ends_at: at(-2 * DAY), completed_at: at(-2 * DAY),
    })

    const { data } = await student.db.from('study_sessions').select().in('id', [past.id, future.id, done.id]).order('starts_at')
    const statuses = (data as StudySessionRow[]).map((row) => [row.title, toStudySession(row, undefined, NOW).status])
    expect(statuses).toEqual([['Done', 'completed'], ['Past', 'missed'], ['Future', 'planned']])
    expect(data?.[0]).not.toHaveProperty('status')

    // The future session turns missed by itself once its end has passed, without any write
    const later = new Date(NOW.getTime() + 2 * DAY)
    expect(toStudySession((data as StudySessionRow[])[2], undefined, later).status).toBe('missed')
  })
})

it('moves a conversation’s last activity forward with each message', async () => {
  const conversation = await insert('conversations', { title: 'Chat', created_at: at(-DAY), updated_at: at(-DAY) })
  await insert('messages', { conversation_id: conversation.id, role: 'user', content: 'Hi', action: 'chat', style: 'simple', created_at: at(0) })
  const after = await student.db.from('conversations').select('updated_at').eq('id', conversation.id).single()
  expect(new Date(after.data?.updated_at as string).getTime()).toBe(NOW.getTime())
})
