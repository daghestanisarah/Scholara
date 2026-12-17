import { describe, expect, it } from 'vitest'
import { browserEnvProblems, hostedEnvProblems, parseDataSource } from '@/lib/dataSource'

/** A JWT-shaped key with the given role (only the payload matters to the check). */
const jwtWithRole = (role: string) =>
  `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${btoa(JSON.stringify({ iss: 'supabase', role })).replaceAll('=', '')}.signature`

const supabaseEnv = { VITE_DATA_SOURCE: 'supabase', VITE_SUPABASE_URL: 'http://127.0.0.1:54321', VITE_SUPABASE_ANON_KEY: 'sb_publishable_abc' }

describe('parseDataSource', () => {
  it('defaults to mock', () => {
    expect(parseDataSource(undefined)).toBe('mock')
    expect(parseDataSource('')).toBe('mock')
    expect(parseDataSource('supabase')).toBe('supabase')
  })

  it('refuses anything else', () => {
    expect(() => parseDataSource('postgres')).toThrow('must be "mock" or "supabase"')
  })
})

describe('browserEnvProblems', () => {
  it('accepts mock mode without any Supabase variable', () => {
    expect(browserEnvProblems({ MODE: 'production' })).toEqual([])
  })

  it('accepts supabase mode with a URL and a public key (publishable or anon)', () => {
    expect(browserEnvProblems(supabaseEnv)).toEqual([])
    expect(browserEnvProblems({ ...supabaseEnv, VITE_SUPABASE_ANON_KEY: jwtWithRole('anon') })).toEqual([])
  })

  it('needs the URL and the key in supabase mode', () => {
    expect(browserEnvProblems({ VITE_DATA_SOURCE: 'supabase' })).toHaveLength(2)
    expect(browserEnvProblems({ ...supabaseEnv, VITE_SUPABASE_URL: '127.0.0.1:54321' })).toEqual([
      'VITE_SUPABASE_URL must be the project URL (http… or https…)',
    ])
  })

  it('refuses a service-role or secret key in any VITE_ variable', () => {
    expect(browserEnvProblems({ ...supabaseEnv, VITE_SUPABASE_ANON_KEY: jwtWithRole('service_role') })).toHaveLength(1)
    expect(browserEnvProblems({ ...supabaseEnv, VITE_SUPABASE_ANON_KEY: 'sb_secret_abc' })).toHaveLength(1)
    expect(browserEnvProblems({ ...supabaseEnv, VITE_OTHER: 'sb_secret_abc' })).toHaveLength(1)
    expect(browserEnvProblems({ VITE_SUPABASE_SERVICE_ROLE_KEY: 'anything' })).toEqual([
      'VITE_SUPABASE_SERVICE_ROLE_KEY: a service-role or secret key must never be a VITE_ variable',
    ])
  })

  it('ignores variables that never reach the browser', () => {
    expect(browserEnvProblems({ SUPABASE_SERVICE_ROLE_KEY: jwtWithRole('service_role') })).toEqual([])
  })

  it('refuses an unknown data source', () => {
    expect(browserEnvProblems({ VITE_DATA_SOURCE: 'firebase' })).toEqual(['VITE_DATA_SOURCE must be "mock" or "supabase", not "firebase"'])
  })
})

describe('hostedEnvProblems (a build on the hosting, D-063)', () => {
  it('accepts the hosted database', () => {
    expect(hostedEnvProblems({ ...supabaseEnv, VITE_SUPABASE_URL: 'https://abc.supabase.co' })).toEqual([])
  })

  it('refuses the demo data and a local database', () => {
    expect(hostedEnvProblems({})).toHaveLength(1)
    expect(hostedEnvProblems({ VITE_DATA_SOURCE: 'mock' })[0]).toContain('visitors get the demo data')
    expect(hostedEnvProblems(supabaseEnv)[0]).toContain('not the local database')
  })
})
