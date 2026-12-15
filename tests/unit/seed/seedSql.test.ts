/**
 * supabase/seed.sql is generated from the mock data (D-057). This fails while it is stale: run
 * `npm run db:seed` after changing src/data/mock.
 */
import { readFileSync } from 'node:fs'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { buildSeedSql, SNAPSHOT_TIMES, timeSql } from '../../../scripts/seed/buildSeedSql'
import type { MockSnapshot } from '../../../scripts/seed/mockSnapshot'
import { NOW } from '../../now'

async function snapshotAt(iso: string): Promise<MockSnapshot> {
  vi.setSystemTime(new Date(iso))
  vi.resetModules()
  const { readMockSnapshot } = await import('../../../scripts/seed/mockSnapshot')
  return readMockSnapshot()
}

afterAll(() => {
  vi.setSystemTime(NOW)
})

it('seed.sql matches the mock data (run `npm run db:seed` if not)', async () => {
  const first = await snapshotAt(SNAPSHOT_TIMES[0])
  const second = await snapshotAt(SNAPSHOT_TIMES[1])
  const onDisk = readFileSync(new URL('../../../supabase/seed.sql', import.meta.url), 'utf8')
  expect(buildSeedSql(first, second) === onDisk).toBe(true)
})

describe('timeSql', () => {
  // The snapshots: Wednesday 9 and Thursday 10 December 2026, 09:00:17.123 in Amman (UTC+3)
  it('keeps a date that moves with today relative to today', () => {
    expect(timeSql('2026-12-11T20:59:00.000Z', '2026-12-12T20:59:00.000Z')).toBe("pg_temp.day_at(2, '23:59')")
    expect(timeSql('2026-11-13T06:00:00.000Z', '2026-11-14T06:00:00.000Z')).toBe("pg_temp.day_at(-26, '09:00')")
  })

  it('keeps a date that stays in the week relative to Monday', () => {
    expect(timeSql('2026-12-07T15:00:00.000Z', '2026-12-07T15:00:00.000Z')).toBe("pg_temp.week_at(0, '18:00')")
    expect(timeSql('2026-12-15T05:00:00.000Z', '2026-12-15T05:00:00.000Z')).toBe("pg_temp.week_at(8, '08:00')")
  })

  it('keeps a moment (not on a whole minute) relative to now', () => {
    expect(timeSql('2026-12-09T04:00:17.123Z', '2026-12-10T04:00:17.123Z')).toBe('pg_temp.ago(7200000)')
  })

  it('refuses a date that follows neither rule', () => {
    expect(() => timeSql('2026-12-11T20:59:00.000Z', '2026-12-13T20:59:00.000Z')).toThrow('neither')
    expect(() => timeSql('2026-12-11T20:59:00.000Z', '2026-12-12T20:58:00.000Z')).toThrow('time of day')
    expect(() => timeSql('2026-12-09T04:00:17.123Z', '2026-12-10T05:00:17.123Z')).toThrow('moment')
  })
})
