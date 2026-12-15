/**
 * Writes supabase/seed.sql from the mock data (`npm run db:seed`). See buildSeedSql.ts.
 * Then `npm run db:reset` loads it into the local database.
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildSeedSql, SEED_TIME_ZONE, SNAPSHOT_TIMES } from './buildSeedSql.ts'
import type { MockSnapshot } from './mockSnapshot.ts'

const snapshotScript = fileURLToPath(new URL('./snapshot.ts', import.meta.url))

function snapshotAt(iso: string): MockSnapshot {
  const output = execFileSync(process.execPath, [snapshotScript, iso], {
    env: { ...process.env, TZ: SEED_TIME_ZONE },
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  })
  return JSON.parse(output) as MockSnapshot
}

const [first, second] = SNAPSHOT_TIMES.map(snapshotAt)
const target = fileURLToPath(new URL('../../supabase/seed.sql', import.meta.url))
writeFileSync(target, buildSeedSql(first, second))
console.log(`Wrote ${target}`)
