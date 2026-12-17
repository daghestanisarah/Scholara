import { execFileSync } from 'node:child_process'
import { defineConfig } from '@playwright/test'
import { TIME_ZONE } from './tests/now'

/**
 * The supabase-mode e2e tests (`npm run test:e2e:supabase`): a supabase build (public key only),
 * served by `vite preview` with the hosting's security headers, against the LOCAL Supabase stack
 * (`npm run db:start` first). Emails are read from the stack's local inbox (Mailpit).
 * Real time here (no frozen clock): Supabase Auth checks token times against its own clock.
 */
process.env.TZ = TIME_ZONE

const PORT = 4318
const ORIGIN = `http://127.0.0.1:${PORT}`
const channel = process.env.PW_CHANNEL ?? (process.env.CI ? undefined : 'chrome')

function stackStatus(): { API_URL: string; PUBLISHABLE_KEY: string } {
  try {
    return JSON.parse(execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))
  } catch {
    throw new Error('The local database is not running: start it with `npm run db:start` (see tests/README.md)')
  }
}
const stack = stackStatus()

export default defineConfig({
  testDir: 'tests/e2e-supabase',
  // One account flow at a time: they share the inbox and the auth rate limits
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 60_000,
  // The local database answers slowly while a laptop is busy
  expect: { timeout: 20_000 },
  // `github`: a failed test shows its name and error on the run's page
  reporter: process.env.CI ? [['list'], ['github'], ['html', { open: 'never', outputFolder: 'playwright-report-supabase' }]] : [['list']],
  outputDir: 'test-results-supabase',
  use: {
    baseURL: ORIGIN,
    browserName: 'chromium',
    channel: channel === 'chromium' ? undefined : channel,
    viewport: { width: 1440, height: 900 },
    timezoneId: TIME_ZONE,
    locale: 'en-GB',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npx vite build --outDir dist-supabase && npx vite preview --outDir dist-supabase --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: ORIGIN,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: 'ignore',
    env: {
      VITE_DATA_SOURCE: 'supabase',
      VITE_SUPABASE_URL: stack.API_URL,
      VITE_SUPABASE_ANON_KEY: stack.PUBLISHABLE_KEY,
    },
  },
})
