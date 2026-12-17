/** The schema rules every table follows (D-054), checked in the database catalog. */
import { expect, it } from 'vitest'
import { psqlJson } from './support/stack'

interface TableInfo {
  table: string
  rls: boolean
  policies: string[]
  hasUserId: boolean
  anonPrivileges: boolean
}

const tables = psqlJson<TableInfo[]>(`
  select json_agg(json_build_object(
    'table', t.tablename,
    'rls', t.rowsecurity,
    'policies', (select coalesce(json_agg(p.cmd order by p.cmd), '[]') from pg_policies p
                 where p.schemaname = 'public' and p.tablename = t.tablename),
    'hasUserId', exists (select 1 from information_schema.columns c
                         where c.table_schema = 'public' and c.table_name = t.tablename and c.column_name = 'user_id'
                           and c.is_nullable = 'NO' and c.column_default = 'auth.uid()'),
    'anonPrivileges', has_table_privilege('anon', format('public.%I', t.tablename), 'select, insert, update, delete')
  ) order by t.tablename)
  from pg_tables t where t.schemaname = 'public'`)

/**
 * Not the student's data (D-065): they can only add rows, and a row outlives its account. Its own
 * rules are checked in errorReports.test.ts.
 */
const studentTables = tables.filter((t) => t.table !== 'error_reports')

it('has the tables of backend step 1 and the error reports', () => {
  expect(tables.map((t) => t.table)).toEqual([
    'academic_calendars', 'academic_events', 'assignments', 'class_meetings', 'conversations', 'courses', 'error_reports', 'exams',
    'materials', 'messages', 'notifications', 'preferences', 'profiles', 'project_milestones', 'projects',
    'session_series', 'study_progress', 'study_sessions', 'study_tasks',
  ])
})

it('turns row-level security on for every table', () => {
  expect(tables.filter((t) => !t.rls).map((t) => t.table)).toEqual([])
})

it('gives every table the four own-rows policies', () => {
  for (const table of studentTables) expect(table.policies, table.table).toEqual(['DELETE', 'INSERT', 'SELECT', 'UPDATE'])
})

it('gives every row an owner that defaults to the signed-in student', () => {
  expect(studentTables.filter((t) => !t.hasUserId).map((t) => t.table)).toEqual([])
})

it('gives the anonymous role no table rights', () => {
  expect(tables.filter((t) => t.anonPrivileges).map((t) => t.table)).toEqual([])
})

it('checks every policy against auth.uid()', () => {
  const loose = psqlJson<string[] | null>(`
    select json_agg(tablename || ' ' || cmd) from pg_policies
    where schemaname = 'public'
      and coalesce(qual, '') not like '%auth.uid()%' and coalesce(with_check, '') not like '%auth.uid()%'`)
  expect(loose).toBeNull()
})

it('has no trace of an LMS connection: no column, domain, constraint, function, trigger, policy or comment (D-066)', () => {
  const traces = psqlJson<string[] | null>(`
    with names(kind, text) as (
      select 'table or column', c.relname || '.' || a.attname from pg_attribute a join pg_class c on c.oid = a.attrelid
        join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public', 'private') and not a.attisdropped
      union all select 'type', t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname in ('public', 'private')
      union all select 'constraint', k.conname || ' ' || pg_get_constraintdef(k.oid) from pg_constraint k
        join pg_namespace n on n.oid = k.connamespace where n.nspname in ('public', 'private')
      union all select 'index', i.indexdef from pg_indexes i where i.schemaname in ('public', 'private')
      union all select 'function', p.proname || ' ' || p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private')
      union all select 'trigger', pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid = t.tgrelid
        join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public', 'private')
      union all select 'policy', concat_ws(' ', policyname, qual, with_check) from pg_policies where schemaname in ('public', 'private')
      union all select 'comment', description from pg_description
    )
    select json_agg(kind || ': ' || left(text, 120)) from names
    where text ~* 'moodle|item_source|guard_synced_item|guard_milestone'`)
  expect(traces).toBeNull()
})

it('keeps where an item came from only for calendar dates and chat replies', () => {
  const withSource = psqlJson<string[]>(`
    select json_agg(table_name order by table_name) from information_schema.columns where table_schema = 'public' and column_name = 'source'`)
  expect(withSource).toEqual(['academic_events', 'messages'])
})
