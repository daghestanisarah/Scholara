/**
 * The seed (D-057): the demo account loads, signs in, and, seeded at the tests' frozen NOW, every value
 * equals the mock data at that same moment, so the demo in supabase mode is the demo in mock mode.
 */
import { beforeAll, expect, it } from 'vitest'
import { DEMO_PASSWORD, seedTables, type SeedTable } from '../../scripts/seed/buildSeedSql'
import { mockStudent } from '@/data/mock/student'
import { toDateOnly } from '@/lib/academicCalendar'
import { addDays, startOfWeek } from '@/lib/dates'
import { NOW } from '../now'
import { DEMO, reseed, seedId, snapshotAt } from './support/seed'
import { anonClient, psqlJson } from './support/stack'

const MOCK_CURRENT_WEEK = mockStudent.currentWeek

let expected: SeedTable[]
let actual: Record<string, Record<string, unknown>[]>

beforeAll(async () => {
  expected = seedTables(await snapshotAt(NOW))
  try {
    reseed(NOW)
    const tables = expected.map((table) => table.table)
    actual = psqlJson(
      `select json_build_object(${tables
        .map((table) => `'${table}', (select coalesce(json_agg(to_jsonb(t)), '[]') from public.${table} t where t.user_id = '${DEMO}')`)
        .join(', ')})`,
    )
  } finally {
    // Back to the normal demo (seeded now), whatever happened
    reseed()
  }
}, 120_000)

it('signs the demo student in with the documented local password', async () => {
  const db = anonClient()
  const { data, error } = await db.auth.signInWithPassword({ email: 'lina.haddad@student.example.edu', password: DEMO_PASSWORD })
  expect(error).toBeNull()
  expect(data.user?.id).toBe(DEMO)
  const courses = await db.from('courses').select('code').order('created_at')
  expect(courses.data?.map((course) => course.code)).toEqual(['CS301', 'CS315', 'CS340', 'CS360', 'MATH250'])
})

it('seeds as many rows as the mock data has', () => {
  for (const table of expected) expect(actual[table.table], table.table).toHaveLength(table.rows.length)
})

/** A seeded value, as the database returns it, against the value the mock data has at NOW. */
function expectedValue(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value
  if ('id' in value) return seedId(value.id as string)
  if ('time' in value) return new Date(value.time as string).getTime()
  if ('completedBy' in value) {
    const end = new Date(value.completedBy as string)
    return end <= NOW ? end.getTime() : null
  }
  if ('json' in value) return value.json
  if ('texts' in value) return value.texts
  return undefined
}

function actualValue(seeded: unknown, stored: unknown): unknown {
  if (seeded && typeof seeded === 'object' && ('time' in seeded || 'completedBy' in seeded)) {
    return stored === null ? null : new Date(stored as string).getTime()
  }
  // `time` columns come back as "10:00:00"
  if (typeof seeded === 'string' && /^\d{2}:\d{2}$/.test(seeded) && typeof stored === 'string') return stored.slice(0, 5)
  return stored
}

it('stores every value the mock data has at the same moment', () => {
  for (const table of expected) {
    const rows = actual[table.table]
    for (const [index, row] of table.rows.entries()) {
      const stored = table.mode === 'update' ? rows[0] : rows.find((candidate) => (candidate.id ?? candidate.course_id) === expectedValue(row.id ?? row.course_id))
      expect(stored, `${table.table} row ${index}`).toBeDefined()
      for (const [column, value] of Object.entries(row)) {
        if (value && typeof value === 'object' && 'sql' in value) continue
        expect(actualValue(value, stored?.[column]), `${table.table}[${index}].${column}`).toEqual(expectedValue(value))
      }
    }
  }
})

it('puts teaching week 1 where the mock’s current week says', () => {
  const weeksAgo = MOCK_CURRENT_WEEK - 1
  expect(actual.profiles[0].teaching_week_one).toBe(toDateOnly(addDays(startOfWeek(NOW), -7 * weeksAgo)))
})

it('completes past sessions the student didn’t skip, and leaves the rest without completion', () => {
  const sessions = expected.find((table) => table.table === 'study_sessions')?.rows ?? []
  const completed = sessions.filter((row) => expectedValue(row.completed_at) !== null).length
  expect(actual.study_sessions.filter((row) => row.completed_at !== null)).toHaveLength(completed)
  // On a Wednesday morning (tests/now.ts): Monday's 2 and Tuesday evening's; Tuesday morning's was skipped
  expect(completed).toBe(3)
})
