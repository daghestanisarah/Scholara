/**
 * Row-level security on EVERY table (D-054): two students, A and B. Each can add, read, change and
 * delete their own rows; neither can read, change or delete the other's, add rows in the other's
 * name, or point at the other's rows; the anonymous key reads nothing.
 */
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { anonClient, createStudent, deleteStudents, psqlJson, type Db, type TestStudent } from './support/stack'

/** Rows each student owns, for the tables that need a parent. */
interface Parents {
  course: string
  assignment: string
  project: string
  conversation: string
}

async function insertOne(db: Db, table: string, row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { data, error } = await db.from(table).insert(row).select().single()
  if (error) throw new Error(`${table}: ${error.message}`)
  return data as Record<string, unknown>
}

async function makeParents(db: Db): Promise<Parents> {
  const course = await insertOne(db, 'courses', { code: 'IT101', title: 'Integration testing' })
  const assignment = await insertOne(db, 'assignments', { course_id: course.id, title: 'Homework', type: 'homework', due_date: '2027-01-10T20:59:00Z' })
  const project = await insertOne(db, 'projects', { course_id: course.id, title: 'Project', due_date: '2027-01-20T20:59:00Z' })
  const conversation = await insertOne(db, 'conversations', { title: 'Chat' })
  await insertOne(db, 'academic_calendars', { semester: 'Spring 2027' })
  return { course: course.id as string, assignment: assignment.id as string, project: project.id as string, conversation: conversation.id as string }
}

interface TableCase {
  table: string
  /** The column that identifies a row. */
  key: string
  /** A new row (without user_id: it defaults to the signed-in student). Absent: the row already exists (one per student). */
  row?: (parents: Parents) => Record<string, unknown>
  /** Whether `row` points at a parent row (so B can try pointing at A's). */
  hasParent?: boolean
  change: Record<string, unknown>
}

const CASES: TableCase[] = [
  { table: 'profiles', key: 'user_id', change: { major: 'Changed' } },
  { table: 'preferences', key: 'user_id', change: { max_session_minutes: 45 } },
  { table: 'academic_calendars', key: 'user_id', change: { semester: 'Changed' } },
  { table: 'courses', key: 'id', row: () => ({ code: 'IT201', title: 'Another course' }), change: { title: 'Renamed' } },
  {
    table: 'class_meetings', key: 'id', hasParent: true,
    row: (p) => ({ course_id: p.course, day: 'monday', start_time: '10:00', end_time: '11:30', type: 'lecture' }),
    change: { location: 'Room 4' },
  },
  {
    table: 'assignments', key: 'id', hasParent: true,
    row: (p) => ({ course_id: p.course, title: 'Lab', type: 'lab', due_date: '2027-01-12T20:59:00Z' }),
    change: { title: 'Lab 2' },
  },
  {
    table: 'projects', key: 'id', hasParent: true,
    row: (p) => ({ course_id: p.course, title: 'Group project', due_date: '2027-02-01T20:59:00Z' }),
    change: { title: 'Renamed project' },
  },
  {
    table: 'project_milestones', key: 'id', hasParent: true,
    row: (p) => ({ project_id: p.project, title: 'Proposal', due_date: '2027-01-15T20:59:00Z' }),
    change: { completed: true },
  },
  {
    table: 'exams', key: 'id', hasParent: true,
    row: (p) => ({ course_id: p.course, title: 'Quiz 1', type: 'quiz', starts_at: '2027-01-14T07:00:00Z', duration_minutes: 30 }),
    change: { location: 'Hall A' },
  },
  {
    table: 'academic_events', key: 'id', hasParent: true,
    row: (p) => ({ title: 'Course trip', category: 'other', start_date: '2027-01-21', course_id: p.course }),
    change: { note: 'Bring a laptop' },
  },
  {
    table: 'materials', key: 'id', hasParent: true,
    row: (p) => ({ course_id: p.course, kind: 'note', title: 'My notes', type: 'notes', body: 'Heaps' }),
    change: { title: 'Better notes' },
  },
  {
    table: 'study_tasks', key: 'id', hasParent: true,
    row: (p) => ({ course_id: p.course, title: 'Revise chapter 3', estimated_minutes: 60 }),
    change: { priority: 'high' },
  },
  {
    table: 'session_series', key: 'id',
    row: () => ({ id: `series-${randomUUID()}`, interval_weeks: 1, weekdays: ['monday', 'wednesday'], until_date: '2027-01-31' }),
    change: { interval_weeks: 2 },
  },
  {
    table: 'study_sessions', key: 'id', hasParent: true,
    row: (p) => ({
      course_id: p.course, title: 'Homework time', type: 'assignment_work',
      starts_at: '2027-01-04T15:00:00Z', ends_at: '2027-01-04T16:00:00Z', assignment_id: p.assignment,
    }),
    change: { completed_at: '2027-01-04T16:00:00+00:00' },
  },
  {
    table: 'study_progress', key: 'course_id', hasParent: true,
    row: (p) => ({ course_id: p.course, weekly_goal_hours: 5, weekly_history: [{ weekStart: '2026-12-27T21:00:00.000Z', hours: 4 }] }),
    change: { topics_completed: 3 },
  },
  {
    table: 'notifications', key: 'id', hasParent: true,
    row: (p) => ({ type: 'deadline_reminder', title: 'Due soon', course_id: p.course, assignment_id: p.assignment }),
    change: { read: true },
  },
  { table: 'conversations', key: 'id', row: () => ({ title: 'Another chat' }), change: { title: 'Renamed chat' } },
  {
    table: 'messages', key: 'id', hasParent: true,
    row: (p) => ({ conversation_id: p.conversation, role: 'user', content: 'Hello', action: 'chat', style: 'simple' }),
    change: { content: 'Hello again' },
  },
]

let a: TestStudent
let b: TestStudent
let parentsA: Parents
let parentsB: Parents

beforeAll(async () => {
  ;[a, b] = await Promise.all([createStudent('Alice'), createStudent('Bassam')])
  ;[parentsA, parentsB] = await Promise.all([makeParents(a.db), makeParents(b.db)])
})

afterAll(async () => {
  await deleteStudents(a, b)
})

it('covers every table in the public schema', () => {
  const tables = psqlJson<string[]>("select json_agg(tablename order by tablename) from pg_tables where schemaname = 'public'")
  // error_reports is write-only for students: errorReports.test.ts
  expect([...CASES.map((c) => c.table), 'error_reports'].sort()).toEqual(tables)
})

describe.each(CASES)('$table', (c) => {
  /** A's row for this test: a new one, or the one per student that already exists. */
  async function ownRowOfA(): Promise<unknown> {
    if (!c.row) return a.id
    const row = await insertOne(a.db, c.table, c.row(parentsA))
    return row[c.key]
  }

  async function readAs(db: Db, keyValue: unknown) {
    return db.from(c.table).select().eq(c.key, keyValue)
  }

  it('the owner can add, read, change and delete their rows', async () => {
    const keyValue = await ownRowOfA()
    const read = await readAs(a.db, keyValue)
    expect(read.error).toBeNull()
    expect(read.data).toHaveLength(1)
    expect(read.data?.[0].user_id).toBe(a.id)

    const changed = await a.db.from(c.table).update(c.change).eq(c.key, keyValue).select()
    expect(changed.error).toBeNull()
    expect(changed.data).toHaveLength(1)
    expect(changed.data?.[0]).toMatchObject(c.change)

    if (c.row) {
      const deleted = await a.db.from(c.table).delete().eq(c.key, keyValue).select()
      expect(deleted.error).toBeNull()
      expect(deleted.data).toHaveLength(1)
      expect((await readAs(a.db, keyValue)).data).toHaveLength(0)
    }
  })

  it("another student can't read, change, delete or add rows in the owner's name", async () => {
    const keyValue = await ownRowOfA()
    const before = (await readAs(a.db, keyValue)).data?.[0]

    const read = await readAs(b.db, keyValue)
    expect(read.error).toBeNull()
    expect(read.data).toEqual([])

    const changed = await b.db.from(c.table).update(c.change).eq(c.key, keyValue).select()
    expect(changed.data ?? []).toEqual([])
    const deleted = await b.db.from(c.table).delete().eq(c.key, keyValue).select()
    expect(deleted.data ?? []).toEqual([])
    // A's row is untouched
    expect((await readAs(a.db, keyValue)).data?.[0]).toEqual(before)

    // A row in A's name: refused by the policy
    const forged = await b.db.from(c.table).insert({ ...(c.row ? c.row(parentsB) : {}), user_id: a.id })
    expect(forged.error?.code).toBe('42501')

    // A row in B's own name that points at A's parent: refused by the (parent, user_id) foreign key
    if (c.hasParent && c.row) {
      const pointing = await b.db.from(c.table).insert(c.row(parentsA))
      expect(pointing.error?.code).toBe('23503')
    }

    if (c.row) await a.db.from(c.table).delete().eq(c.key, keyValue)
  })

  it("the anonymous key can't read or write anything", async () => {
    const anon = anonClient()
    const read = await anon.from(c.table).select()
    expect(read.error?.code).toBe('42501')
    const write = await anon.from(c.table).insert(c.row ? c.row(parentsA) : { user_id: a.id })
    expect(write.error?.code).toBe('42501')
  })
})
