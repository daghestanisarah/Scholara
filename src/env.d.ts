/// <reference types="vite/client" />

/** The build's environment variables (see .env.example). All of them end up in the browser bundle. */
interface ImportMetaEnv {
  /** `mock` (default) or `supabase` (D-053). */
  readonly VITE_DATA_SOURCE?: string
  /** The Supabase project URL (supabase mode). */
  readonly VITE_SUPABASE_URL?: string
  /** The PUBLIC key (publishable or anon). Never the service-role or secret key: the build refuses it. */
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
