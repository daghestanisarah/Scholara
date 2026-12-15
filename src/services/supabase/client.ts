/**
 * The Supabase client for the browser (supabase mode only, D-053). It uses the PUBLIC key: every
 * request runs as the signed-in student, and row-level security limits it to their own rows (D-054).
 * Created on first use, so mock builds never start it.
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
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'scholara-auth' },
    })
  }
  return client
}
