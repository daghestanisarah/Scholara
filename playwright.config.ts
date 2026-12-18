import { defineConfig } from '@playwright/test'
import { TIME_ZONE } from './tests/now'

// Expected dates in the tests are formatted in the app's time zone too
process.env.TZ = TIME_ZONE

/** A port of its own, so a running `npm run preview` (4173) is never tested by mistake. */
const PORT = 4317
/** IPv4 on purpose: `localhost` may resolve to ::1 first, which `vite preview` doesn't listen on. */
const ORIGIN = `http://127.0.0.1:${PORT}`

/**
 * Browser: Playwright's Chromium (pinned, used in CI). Its builds don't support macOS 13, so locally
 * the installed Google Chrome (also Chromium) is used instead; override with PW_CHANNEL (e.g. "chromium").
 */
const channel = process.env.PW_CHANNEL ?? (process.env.CI ? undefined : 'chrome')

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : '50%',
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  // In CI the `github` reporter also turns each failure into an annotation on the run
  reporter: process.env.CI ? [['list'], ['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: ORIGIN,
    browserName: 'chromium',
    channel: channel === 'chromium' ? undefined : channel,
    viewport: { width: 1440, height: 900 },
    timezoneId: TIME_ZONE,
    locale: 'en-GB',
    trace: 'retain-on-failure',
  },
  /**
   * Chromium runs everything. WebKit (Safari's engine) runs the time zone spec, in CI only:
   * Playwright's WebKit builds don't support macOS 13 either, so it can't run on the Mac.
   */
  projects: [
    { name: 'chromium' },
    ...(process.env.CI
      ? [{ name: 'webkit', testMatch: /time-zones\.spec\.ts$/, use: { browserName: 'webkit' as const, channel: undefined } }]
      : []),
  ],
  // The production build, served by `vite preview`, started (and stopped) by Playwright
  webServer: {
    command: `npm run build && npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: ORIGIN,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: 'ignore',
  },
})
