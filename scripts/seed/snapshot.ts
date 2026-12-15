/**
 * Prints the mock data as JSON, as it is at the time given as the first argument (an ISO time).
 * Run by generate.ts (one process per time, so the mock modules load fresh at each).
 * Usage: TZ=Asia/Amman node scripts/seed/snapshot.ts 2026-12-09T09:00:17.123+03:00
 */
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const at = new Date(process.argv[2] ?? '')
if (Number.isNaN(at.getTime())) throw new Error('Pass the time as an ISO string')

// Freeze Date (only `new Date()` and `Date.now()`) before the mock modules load
const RealDate = Date
class FrozenDate extends RealDate {
  constructor(...args: ConstructorParameters<DateConstructor> | []) {
    if (args.length === 0) super(at.getTime())
    else super(...(args as ConstructorParameters<DateConstructor>))
  }
  static now(): number {
    return at.getTime()
  }
}
globalThis.Date = FrozenDate as DateConstructor

const { module } = await runnerImport<typeof import('./mockSnapshot.ts')>(fileURLToPath(new URL('./mockSnapshot.ts', import.meta.url)), {
  configFile: false,
  // The `@/` alias of vite.config.ts (the plugins there are for the browser build)
  resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
})
process.stdout.write(JSON.stringify(module.readMockSnapshot()))
