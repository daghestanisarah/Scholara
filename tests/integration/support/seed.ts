/**
 * The demo seed in the integration tests (D-057): the uuid a mock id gets, reloading the demo account
 * at a chosen moment, and the mock data at that moment (to compare with what was seeded).
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { vi } from 'vitest'
import type { MockSnapshot } from '../../../scripts/seed/mockSnapshot'
import { psql } from './stack'

const seedSql = readFileSync(new URL('../../../supabase/seed.sql', import.meta.url), 'utf8')

/** The uuid the seed gives a mock id (`pg_temp.id`). */
export function seedId(key: string): string {
  const hex = createHash('md5').update(`scholara-seed:${key}`).digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** The demo student's uuid. */
export const DEMO = seedId('student-001')

/** Reloads the demo account, seeded at `seedNow` (or the real now). */
export function reseed(seedNow?: Date) {
  const setting = seedNow ? `set scholara.seed_now = '${seedNow.toISOString()}';` : ''
  psql(`${setting}\ndelete from auth.users where id = '${DEMO}';\n${seedSql}`)
}

/** The mock data as it reads at `now` (the mock dates are relative to the time they are loaded). */
export async function snapshotAt(now: Date): Promise<MockSnapshot> {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(now)
  vi.resetModules()
  const { readMockSnapshot } = await import('../../../scripts/seed/mockSnapshot')
  const snapshot = readMockSnapshot()
  vi.useRealTimers()
  return snapshot
}
