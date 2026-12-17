/**
 * The database's rules beyond ownership: grades (D-066: the owner edits and deletes graded work, nobody
 * else does, and a grade has to make sense), the course-delete cascade (D-055), cleared links (D-056), session
 * status from completion only (D-054) and conversation activity.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { toStudySession, type StudySessionRow } from '@/services/supabase/rows'
import { NOW } from '../now'
import { createStudent, deleteStudents, psql, type TestStudent } from './support/stack'

const DAY = 86_400_000
const at = (offsetMs: number) => new Date(NOW.getTime() + offsetMs).toISOString()

let student: TestStudent
let other: TestStudent

async function insert(table: string, row: Record<string, unknown>, db = student.db): Promise<Record<string, unknown>> {
  const { data, error } = await db.from(table).insert(row).select().single()
  if (error) throw new Error(`${table}: ${error.message}`)
  return data as Record<string, unknown>
}

beforeAll(async () => {
  ;[student, other] = await Promise.all([createStudent('Rules'), createStudent('Other')])
})

afterAll(async () => {
  await deleteStudents(student, other)
})

describe('graded work (D-066)', () => {
  const GRADED = { grade: 17.5, max_grade: 20 }
  let courseId: unknown

  /** One graded row of each kind, as the student adds them. */
  const gradedRows = async () => ({
    assignments: await insert('assignments', { course_id: courseId, title: 'Homework', type: 'homework', due_date: at(-5 * DAY), status: 'graded', ...GRADED }),
    projects: await insert('projects', { course_id: courseId, title: 'Project', due_date: at(-5 * DAY), status: 'graded', ...GRADED }),
    exams: await insert('exams', { course_id: courseId, title: 'Quiz', type: 'quiz', starts_at: at(-3 * DAY), duration_minutes: 20, ...GRADED }),
  })

  beforeAll(async () => {
    courseId = (await insert('courses', { code: 'GR100', title: 'Graded course' })).id
  })

  it('its owner edits it, its grade and its milestones, and deletes it', async () => {
    const rows = await gradedRows()
    const milestone = await insert('project_milestones', { project_id: rows.projects.id, title: 'Proposal', due_date: at(-9 * DAY) })
    expect((await student.db.from('project_milestones').update({ completed: true }).eq('id', milestone.id).select('completed').single()).data).toEqual({ completed: true })
    for (const [table, row] of Object.entries(rows)) {
      const edited = await student.db.from(table).update({ title: 'Renamed', grade: 19 }).eq('id', row.id).select('title, grade').single()
      expect(edited.data, table).toEqual({ title: 'Renamed', grade: 19 })
      const deleted = await student.db.from(table).delete().eq('id', row.id).select('id')
      expect(deleted.data, table).toEqual([{ id: row.id }])
    }
  })

  it('another student can’t edit or delete it (RLS)', async () => {
    for (const [table, row] of Object.entries(await gradedRows())) {
      expect((await other.db.from(table).update({ title: 'Taken', grade: 1 }).eq('id', row.id).select('id')).data, table).toEqual([])
      expect((await other.db.from(table).delete().eq('id', row.id).select('id')).data, table).toEqual([])
      const kept = await student.db.from(table).select('title, grade').eq('id', row.id).single()
      expect(kept.data, table).toEqual({ title: row.title, grade: 17.5 })
    }
  })

  it('refuses a grade above “out of”, a negative grade and “out of” 0', async () => {
    for (const [table, row] of Object.entries(await gradedRows())) {
      for (const change of [{ grade: 20.5 }, { grade: -1 }, { grade: 0, max_grade: 0 }]) {
        const { error } = await student.db.from(table).update(change).eq('id', row.id)
        expect(error?.code, `${table} ${JSON.stringify(change)}`).toBe('23514')
      }
    }
  })

  it('an assignment or project has a grade exactly when it is “graded”', async () => {
    const { assignments, projects } = await gradedRows()
    for (const [table, row] of Object.entries({ assignments, projects })) {
      const change = async (values: Record<string, unknown>) => (await student.db.from(table).update(values).eq('id', row.id)).error?.code
      expect(await change({ status: 'submitted' }), `${table}: a grade without “graded”`).toBe('23514')
      expect(await change({ grade: null }), `${table}: “graded” without a grade`).toBe('23514')
      expect(await change({ status: 'submitted', grade: null }), `${table}: cleared`).toBeUndefined()
    }
  })
})

describe('deleting', () => {
  it('a course deletes everything in it, graded work included (D-055)', async () => {
    const course = await insert('courses', { code: 'DEL100', title: 'To delete' })
    const id = course.id as string
    await insert('class_meetings', { course_id: id, day: 'monday', start_time: '08:00', end_time: '09:00', type: 'lecture' })
    const assignment = await insert('assignments', { course_id: id, title: 'Homework', type: 'homework', due_date: at(DAY) })
    await insert('assignments', { course_id: id, title: 'Marked', type: 'quiz', due_date: at(-DAY), status: 'graded', grade: 5 })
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
