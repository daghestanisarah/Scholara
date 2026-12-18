/**
 * The local Supabase stack for the integration tests (`npm run db:start` first).
 *
 * The service-role key is used ONLY here, to create and delete test accounts and to set up rows a
 * student can't make. It is read from `supabase status` when the tests
 * run, never from a file, and never reaches src/ or the browser (D-053).
 */
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { TIME_ZONE } from '../../now'

interface StackStatus {
  API_URL: string
  PUBLISHABLE_KEY: string
  SERVICE_ROLE_KEY: string
}

/** The database container (`project_id` in supabase/config.jsonc). */
const DB_CONTAINER = 'supabase_db_scholara'

let status: StackStatus | undefined

function stack(): StackStatus {
  if (!status) {
    try {
      status = JSON.parse(execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })) as StackStatus
    } catch {
      throw new Error('The local database is not running: start it with `npm run db:start` (see tests/README.md)')
    }
  }
  return status
}

/** What the browser build gets: the API URL and the PUBLIC key (for `services/supabase/client.ts`). */
export function browserEnv(): { VITE_SUPABASE_URL: string; VITE_SUPABASE_ANON_KEY: string } {
  return { VITE_SUPABASE_URL: stack().API_URL, VITE_SUPABASE_ANON_KEY: stack().PUBLISHABLE_KEY }
}

/** Untyped on purpose: the RLS tests go through every table by name. */
export type Db = SupabaseClient

const noSession = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }

/** A browser-like client with the public key and no session (the "anon" role). */
export function anonClient(): Db {
  return createClient(stack().API_URL, stack().PUBLISHABLE_KEY, noSession)
}

let admin: Db | undefined

/** The service-role client: bypasses RLS. Tests only. */
export function adminClient(): Db {
  admin ??= createClient(stack().API_URL, stack().SERVICE_ROLE_KEY, noSession)
  return admin
}

export interface TestStudent {
  id: string
  email: string
  password: string
  /** Signed in as this student (public key + their session): what the browser will do. */
  db: Db
}

export const uniqueEmail = (label: string) => `it-${label}-${randomUUID()}@example.com`

/** A confirmed account, signed in. Its time zone is the tests' (like a sign-up from a browser there, D-068). */
/** `metadata`: more sign-up metadata, e.g. `{ week_start: 'saturday' }` (D-069). */
export async function createStudent(
  firstName = 'Test',
  timeZone: string | null = TIME_ZONE,
  metadata: Record<string, string> = {},
): Promise<TestStudent> {
  const email = uniqueEmail(firstName.toLowerCase())
  const password = `pw-${randomUUID()}`
  const { data, error } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { first_name: firstName, last_name: 'Student', ...(timeZone !== null && { time_zone: timeZone }), ...metadata },
  })
  if (error) throw error
  const db = anonClient()
  const signIn = await db.auth.signInWithPassword({ email, password })
  if (signIn.error) throw signIn.error
  return { id: data.user.id, email, password, db }
}

export async function deleteStudents(...students: (TestStudent | undefined)[]): Promise<void> {
  for (const student of students) {
    if (!student) continue
    const { error } = await adminClient().auth.admin.deleteUser(student.id)
    if (error) throw error
  }
}

/** Runs SQL as the database owner (psql in the database container): setup and checks only. */
export function psql(sqlText: string): string {
  return execFileSync('docker', ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'], {
    input: sqlText,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim()
}

/** The JSON a query's single value holds (e.g. `select json_agg(...)`). */
export function psqlJson<T>(query: string): T {
  return JSON.parse(psql(query) || 'null') as T
}
