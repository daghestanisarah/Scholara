/**
 * The Supabase client for the browser (supabase mode only, D-053). It uses the PUBLIC key: every
 * request runs as the signed-in student, and row-level security limits it to their own rows (D-054).
 * Created on first use, so mock builds never start it.
 *
 * The session (access + refresh token) is kept in localStorage under `scholara-auth` (D-058).
 * Email links use the implicit flow (the tokens arrive in the URL hash and are removed at once), so a
 * confirmation link also works when it is opened in another browser than the one that signed up.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

let client: SupabaseClient<Database> | undefined

export function supabase(): SupabaseClient<Database> {
  if (!client) {
    const url = import.meta.env.VITE_SUPABASE_URL
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY
    if (!url || !key) throw new Error('Supabase mode needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see .env.example)')
    client = createClient<Database>(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'scholara-auth', flowType: 'implicit' },
    })
  }
  return client
}

/** The signed-in student's id, or an error when the session has ended. */
export async function requireUserId(): Promise<string> {
  const { data } = await supabase().auth.getSession()
  const id = data.session?.user.id
  if (!id) throw new Error('Not signed in')
  return id
}

/** An absolute link into this app for an email (sign-up confirmation, password reset, email change). */
export function appLink(path: string): string {
  return new URL(path, window.location.origin).toString()
}

/** Throws a failed query's error (with its Postgres code), otherwise returns its data. */
export function rowsOrThrow<T>(result: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (result.error) throw Object.assign(new Error(result.error.message), { code: result.error.code })
  if (result.data === null || result.data === undefined) throw new Error('No data returned')
  return result.data as NonNullable<T>
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Database ids are uuids; anything else (e.g. an old mock link like `asg-cs301-1`) matches no row. */
export function isUuid(id: string): boolean {
  return UUID.test(id)
}
