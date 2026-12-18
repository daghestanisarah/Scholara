import { test as base, expect, type Page } from '@playwright/test'
import { NOW } from '../../now'

export type Theme = 'light' | 'dark' | 'system'

interface Options {
  /** The frozen time for this test (default: the shared NOW). */
  now: Date
  theme: Theme
  /** Start with a (mock) session, like a returning student. */
  signedIn: boolean
}

interface Fixtures {
  /** Console errors and uncaught exceptions so far; the test fails if any remain at the end. */
  consoleErrors: string[]
  _consoleCheck: void
}

/**
 * Every e2e test uses this `test`:
 * - **frozen clock** (`page.clock.setFixedTime`): `Date` always returns `now`; timers keep running, so
 *   mock delays and toasts behave normally. The mock data is relative to now, so results are stable.
 * - **theme and session** seeded once per tab (a reload keeps what the app stored since).
 * - **no network** except the preview server: Google Fonts gets an empty stylesheet (the app falls
 *   back to the system font), anything else is aborted. A DNS problem can't fail a run.
 * - **no console errors**: any `console.error`/warning or uncaught exception fails the test.
 */
/**
 * Warnings only WebKit prints, about the browser's own optimisations, not about the app: the Inter
 * preload (D-052) when a page renders before it's needed, and the missing cross-origin isolation
 * (no page uses SharedArrayBuffer). Anything else still fails the test.
 */
const WEBKIT_NOTICES = [/was preloaded using link preload but not used within a few seconds/, /is not cross-origin isolated/]

export const test = base.extend<Options & Fixtures>({
  now: [NOW, { option: true }],
  theme: ['light', { option: true }],
  signedIn: [true, { option: true }],

  consoleErrors: async ({ page, browserName }, provide) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
    page.on('console', (message) => {
      if (message.type() !== 'error' && message.type() !== 'warning') return
      if (browserName === 'webkit' && WEBKIT_NOTICES.some((notice) => notice.test(message.text()))) return
      errors.push(`console.${message.type()}: ${message.text()}`)
    })
    await provide(errors)
  },

  page: async ({ page, now, theme, signedIn, baseURL }, provide) => {
    // Nothing leaves the machine (Inter is self-hosted, D-052)
    await page.context().route(
      (url) => !url.href.startsWith(baseURL ?? 'http://localhost'),
      (route) => route.abort(),
    )
    await page.clock.setFixedTime(now)
    await page.addInitScript(
      ({ theme, signedIn }) => {
        if (sessionStorage.getItem('test-seeded')) return
        sessionStorage.setItem('test-seeded', '1')
        localStorage.setItem('scholara-theme', theme)
        if (signedIn) localStorage.setItem('scholara-session', '1')
        else localStorage.removeItem('scholara-session')
      },
      { theme, signedIn },
    )
    await provide(page)
  },

  // Checked after every test (auto fixture), so a test can't forget it
  _consoleCheck: [
    async ({ consoleErrors }, provide) => {
      await provide()
      expect(consoleErrors, 'console errors or uncaught exceptions').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
export type { Page }
