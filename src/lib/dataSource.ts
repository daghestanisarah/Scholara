/**
 * The app's two data sources (D-053), chosen at build time with VITE_DATA_SOURCE:
 * - `mock` (default): the in-memory demo data in src/data/mock;
 * - `supabase`: the database, through the services in src/services/supabase.
 * Pure: also used by vite.config.ts to refuse a build with unsafe browser variables.
 */
export const DATA_SOURCES = ['mock', 'supabase'] as const

export type DataSource = (typeof DATA_SOURCES)[number]

export function parseDataSource(value: string | undefined): DataSource {
  if (value === undefined || value === '') return 'mock'
  const source = DATA_SOURCES.find((candidate) => candidate === value)
  if (!source) throw new Error(`VITE_DATA_SOURCE must be "mock" or "supabase", not "${value}"`)
  return source
}

/** The role inside a Supabase JWT key ("anon", "service_role"), or null when it isn't one. */
function jwtRole(value: string): string | null {
  const payload = value.split('.')[1]
  if (!value.startsWith('eyJ') || !payload) return null
  try {
    const json = JSON.parse(atob(payload.replaceAll('-', '+').replaceAll('_', '/'))) as { role?: unknown }
    return typeof json.role === 'string' ? json.role : null
  } catch {
    return null
  }
}

/**
 * Why the VITE_ variables (all of which end up in the browser bundle) are unsafe or incomplete;
 * empty when they are fine. Only the public key may reach the browser, never the service-role or
 * secret key (D-053): those bypass row-level security.
 */
export function browserEnvProblems(env: Record<string, unknown>): string[] {
  const problems: string[] = []
  const vars = Object.entries(env).filter((entry): entry is [string, string] => entry[0].startsWith('VITE_') && typeof entry[1] === 'string')

  for (const [name, value] of vars) {
    if (/SERVICE|SECRET/i.test(name)) problems.push(`${name}: a service-role or secret key must never be a VITE_ variable`)
    else if (value.startsWith('sb_secret_') || jwtRole(value) === 'service_role') {
      problems.push(`${name} holds a service-role or secret key; use the public (publishable or anon) key`)
    }
  }

  let source: DataSource = 'mock'
  try {
    source = parseDataSource(env.VITE_DATA_SOURCE as string | undefined)
  } catch (error) {
    problems.push((error as Error).message)
  }
  if (source === 'supabase') {
    const url = env.VITE_SUPABASE_URL
    if (typeof url !== 'string' || !/^https?:\/\/\S+$/.test(url)) problems.push('VITE_SUPABASE_URL must be the project URL (http… or https…)')
    if (typeof env.VITE_SUPABASE_ANON_KEY !== 'string' || env.VITE_SUPABASE_ANON_KEY === '') {
      problems.push('VITE_SUPABASE_ANON_KEY must be the public key (publishable or anon)')
    }
  }
  return problems
}

/**
 * Extra checks for a build made by the hosting (D-063): a real deploy uses the hosted database, never
 * the demo data or a database on someone's own computer. Empty when it is fine to publish.
 */
export function hostedEnvProblems(env: Record<string, unknown>): string[] {
  if (env.VITE_DATA_SOURCE !== 'supabase') {
    return ['VITE_DATA_SOURCE must be "supabase" on the hosting, otherwise visitors get the demo data']
  }
  const url = env.VITE_SUPABASE_URL
  if (typeof url === 'string' && !url.startsWith('https://')) {
    return ['VITE_SUPABASE_URL must be the hosted project’s https:// address, not the local database']
  }
  return []
}
