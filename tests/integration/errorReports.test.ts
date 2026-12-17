/**
 * Error reports (D-065): a signed-in student can add their own and nothing else; the database limits
 * them to 20 an hour, cuts long texts, keeps them without an owner after the account is deleted, and
 * its cleanup removes only old ones.
 */
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { anonClient, browserEnv, createStudent, deleteStudents, psql, psqlJson, type TestStudent } from './support/stack'

let a: TestStudent
let b: TestStudent

beforeAll(async () => {
  ;[a, b] = await Promise.all([createStudent('Alice'), createStudent('Bassam')])
})

afterAll(async () => {
  await deleteStudents(a, b)
  psql(`delete from public.error_reports where message like 'it-%'`)
})

const report = (message = `it-${randomUUID()}`) => ({ kind: 'render', message, stack: 'at App', route: '/courses/:courseId', app_version: 'abc', user_agent: 'Test' })

interface Row {
  id: string
  user_id: string | null
  message: string
  stack: string
  user_agent: string
}
const rowsWith = (message: string) => psqlJson<Row[] | null>(`select json_agg(r) from public.error_reports r where message = '${message}'`) ?? []

describe('who can do what', () => {
  it('a student can add a report, saved as their own', async () => {
    const row = report()
    expect((await a.db.from('error_reports').insert(row)).error).toBeNull()
    expect(rowsWith(row.message)).toMatchObject([{ ...row, user_id: a.id }])
  })

  it("not in another student's name, and not with a date or id of their own", async () => {
    for (const extra of [{ user_id: b.id }, { user_id: a.id }, { created_at: '2020-01-01T00:00:00Z' }, { id: randomUUID() }]) {
      const row = report()
      expect((await a.db.from('error_reports').insert({ ...row, ...extra })).error?.code, JSON.stringify(extra)).toBe('42501')
      expect(rowsWith(row.message)).toEqual([])
    }
  })

  it("can't read, change or delete reports, not even their own", async () => {
    const row = report()
    await a.db.from('error_reports').insert(row)
    expect((await a.db.from('error_reports').select()).error?.code).toBe('42501')
    expect((await a.db.from('error_reports').update({ message: 'changed' }).eq('message', row.message)).error?.code).toBe('42501')
    expect((await a.db.from('error_reports').delete().eq('message', row.message)).error?.code).toBe('42501')
    expect(rowsWith(row.message)).toHaveLength(1)
  })

  it('a signed-out visitor can do nothing', async () => {
    const anon = anonClient()
    expect((await anon.from('error_reports').insert(report())).error?.code).toBe('42501')
    expect((await anon.from('error_reports').select()).error?.code).toBe('42501')
  })

  it('the only policy is the insert one, and only the report columns may be written', () => {
    expect(psqlJson(`select json_agg(json_build_object('cmd', cmd, 'roles', roles::text, 'check', with_check)) from pg_policies where tablename = 'error_reports'`)).toEqual([
      { cmd: 'INSERT', roles: '{authenticated}', check: expect.stringContaining('user_id = ( SELECT auth.uid()') },
    ])
    expect(
      psqlJson(`select json_agg(column_name::text || ' ' || privilege_type order by column_name) from information_schema.column_privileges
                where table_name = 'error_reports' and grantee in ('anon', 'authenticated')`),
    ).toEqual(['app_version', 'kind', 'message', 'route', 'stack', 'user_agent'].map((column) => `${column} INSERT`))
  })

  it('an unknown kind is refused', async () => {
    expect((await a.db.from('error_reports').insert({ ...report(), kind: 'other' })).error?.code).toBe('23514')
  })
})

it('long texts are cut', async () => {
  const message = `it-${randomUUID()}`
  await a.db.from('error_reports').insert({ ...report(message.padEnd(900, 'x')), stack: 's'.repeat(9000), user_agent: 'u'.repeat(900) })
  const [row] = rowsWith(message.padEnd(500, 'x'))
  expect(row.stack).toHaveLength(4000)
  expect(row.user_agent).toHaveLength(300)
})

it('the 21st report within an hour is skipped without an error; older ones and other students don’t count', async () => {
  const count = () => psqlJson<number>(`select count(*) from public.error_reports where user_id = '${b.id}'`)
  // Sent together: the limit must hold then too
  const results = await Promise.all(Array.from({ length: 25 }, () => b.db.from('error_reports').insert(report())))
  expect(results.map((result) => result.error)).toEqual(Array(25).fill(null))
  expect(count()).toBe(20)
  expect((await a.db.from('error_reports').insert(report())).error).toBeNull()

  psql(`update public.error_reports set created_at = now() - interval '61 minutes' where user_id = '${b.id}'`)
  await b.db.from('error_reports').insert(report())
  expect(count()).toBe(21)
})

describe('the 90-day cleanup', () => {
  it('deletes only older reports', () => {
    const [old, recent] = [`it-old-${randomUUID()}`, `it-recent-${randomUUID()}`]
    psql(`insert into public.error_reports (kind, message, created_at) values
      ('render', '${old}', now() - interval '91 days'), ('render', '${recent}', now() - interval '89 days')`)
    expect(Number(psql('select private.delete_old_error_reports()'))).toBeGreaterThanOrEqual(1)
    expect(rowsWith(old)).toEqual([])
    expect(rowsWith(recent)).toHaveLength(1)
  })

  it('students can’t run it', () => {
    expect(
      psqlJson(`select json_build_array(
        has_function_privilege('authenticated', 'private.delete_old_error_reports()', 'execute'),
        has_function_privilege('anon', 'private.delete_old_error_reports()', 'execute'))`),
    ).toEqual([false, false])
  })
})

it('a report stays after the account is deleted, without an owner', async () => {
  const gone = await createStudent('Gone')
  const row = report()
  await gone.db.from('error_reports').insert(row)
  await deleteStudents(gone)
  expect(rowsWith(row.message)).toMatchObject([{ user_id: null }])
})

it('the app’s own sender saves a report as the signed-in student', async () => {
  const env = browserEnv()
  vi.stubEnv('VITE_SUPABASE_URL', env.VITE_SUPABASE_URL)
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', env.VITE_SUPABASE_ANON_KEY)
  const { supabase } = await import('@/services/supabase/client')
  const { supabaseSendReport } = await import('@/services/supabase/errorReporting')
  await supabase().auth.signInWithPassword({ email: a.email, password: a.password })
  const message = `it-${randomUUID()}`
  await supabaseSendReport({ kind: 'chunk', message, stack: null, route: '/planner', appVersion: 'v1', userAgent: 'Test' })
  expect(rowsWith(message)).toMatchObject([{ user_id: a.id, kind: 'chunk', route: '/planner', app_version: 'v1' }])
  await supabase().auth.signOut()
})
