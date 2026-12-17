/**
 * Every service has left the mock data in supabase mode (D-062): a service that reads src/data/mock
 * must pick a real implementation with `IS_SUPABASE`. The built files are checked too
 * (tests/e2e-supabase/smoke.spec.ts), and the supabase e2e tests run with the mock files emptied.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const services = new URL('../../../src/services/', import.meta.url)
const files = readdirSync(services).filter((name) => name.endsWith('Service.ts'))
const twins = readdirSync(new URL('supabase/', services)).filter((name) => name.endsWith('Service.ts'))

/**
 * Not the student's data, so there is nothing to store: the AI answers are marked as demos until a
 * provider is connected, and so is the Moodle connection.
 */
const DEMO_IN_BOTH_MODES = ['aiService.ts', 'assistantService.ts', 'moodleService.ts']

describe('no service falls back to mock data in supabase mode', () => {
  it('finds the services', () => {
    expect(files.length).toBeGreaterThanOrEqual(17)
  })

  it.each(files.filter((name) => !DEMO_IN_BOTH_MODES.includes(name)))('%s has a Supabase implementation and picks it', (name) => {
    expect(twins, 'the twin in src/services/supabase').toContain(name)
    const code = readFileSync(new URL(name, services), 'utf8')
    const service = name.replace('.ts', '')
    const twin = `supabase${service[0].toUpperCase()}${service.slice(1)}`
    expect(code).toMatch(new RegExp(`IS_SUPABASE\\s+\\? ${twin}\\s+: mock\\w+`))
  })

  it('the AI demos read the student’s data through the services, never the mock data', () => {
    for (const name of ['aiService.ts', 'assistantService.ts']) {
      expect(readFileSync(new URL(name, services), 'utf8'), name).not.toContain("from '@/data/mock")
    }
  })

  it('the Moodle demo starts not connected for a real account', () => {
    expect(readFileSync(new URL('moodleService.ts', services), 'utf8')).toContain('IS_SUPABASE ? notConnected() : mockMoodleConnection')
  })

  it('no page, feature, hook or component imports mock data', () => {
    const src = new URL('../../../src/', import.meta.url)
    const importers = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((path) => /\.tsx?$/.test(path) && !path.startsWith('data/') && !path.startsWith('services/'))
      .filter((path) => readFileSync(new URL(path, src), 'utf8').includes("from '@/data/mock"))
    expect(importers).toEqual([])
  })
})
