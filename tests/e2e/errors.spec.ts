/**
 * Errors and updates (D-065). There is no crash switch in the app: a test replaces one page's file on
 * its way to the browser (with code that throws, with nothing, or with index.html), so it is always the
 * real production build that is tested.
 */
import { hasHorizontalOverflow, openPage, pageHeading, SIZES, THEMES, waitForPage } from './support/app'
import { expect, test, type Page } from './support/fixtures'

const SETTINGS_FILE = /\/assets\/SettingsPage-[\w-]+\.js$/
const ASSIGNMENTS_FILE = /\/assets\/AssignmentsPage-[\w-]+\.js$/

const sidebar = (page: Page) => page.getByRole('navigation', { name: 'Main' })
const open = (page: Page, name: string) => sidebar(page).getByRole('link', { name }).click()
const errorHeading = (page: Page) => page.getByRole('heading', { name: 'Something went wrong' })

/** These tests cause errors on purpose: the console may contain them, and nothing else. */
function expectOnly(consoleErrors: string[], expected: RegExp) {
  expect(consoleErrors.filter((text) => !expected.test(text))).toEqual([])
  consoleErrors.length = 0
}
const LOAD_ERRORS = /Failed to load resource|Failed to load module script|dynamically imported module/

/** Counts full page loads from now on. */
function countLoads(page: Page): () => number {
  let loads = 0
  page.on('request', (request) => {
    if (request.isNavigationRequest()) loads++
  })
  return () => loads
}

async function crashSettings(page: Page) {
  await page.route(SETTINGS_FILE, (route) =>
    route.fulfill({ contentType: 'text/javascript', body: "export default function Broken() { throw new Error('test crash') }" }),
  )
}

test.describe('a page that crashes', () => {
  test('shows the error screen in the content area; Reload brings the page back @smoke', async ({ page, consoleErrors }) => {
    await crashSettings(page)
    await openPage(page, '/')
    await open(page, 'Settings')
    await expect(errorHeading(page)).toBeFocused()
    await expect(page.getByRole('alert')).toHaveText('Your data is safe. Reload the page to try again.')
    await expect(page.getByText('Page not found')).toHaveCount(0)
    // No technical details for students
    await expect(page.getByText('test crash')).toHaveCount(0)
    // The shell is still there and works
    await expect(page.getByRole('main')).toHaveCount(1)
    await open(page, 'Assignments')
    await expect(pageHeading(page)).toHaveText('Assignments')
    await open(page, 'Settings')
    await expect(errorHeading(page)).toBeVisible()

    await page.unroute(SETTINGS_FILE)
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Reload' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(pageHeading(page)).toHaveText('Settings')
    await waitForPage(page)
    expectOnly(consoleErrors, /test crash/)
  })

  test('"Go to Overview" leaves the error screen', async ({ page, consoleErrors }) => {
    await crashSettings(page)
    await openPage(page, '/settings')
    await page.getByRole('link', { name: 'Go to Overview' }).click()
    await expect(pageHeading(page)).toContainText('Good morning')
    expectOnly(consoleErrors, /test crash/)
  })

  for (const theme of THEMES) {
    test.describe(theme, () => {
      test.use({ theme, viewport: SIZES.phone })
      test('fits a phone', async ({ page, consoleErrors }) => {
        await crashSettings(page)
        await openPage(page, '/settings')
        await expect(errorHeading(page)).toBeInViewport()
        await expect(page.getByRole('link', { name: 'Go to Overview' })).toBeInViewport()
        expect(await hasHorizontalOverflow(page)).toBe(false)
        expectOnly(consoleErrors, /test crash/)
      })
    })
  }
})

test('an unknown address still shows "Page not found"', async ({ page }) => {
  await openPage(page, '/no-such-page')
  await expect(pageHeading(page)).toHaveText('Page not found')
  await expect(errorHeading(page)).toHaveCount(0)
})

test.describe('a page file that is gone after a deploy', () => {
  test('reloads once by itself and opens the page that was clicked @smoke', async ({ page, consoleErrors }) => {
    await openPage(page, '/')
    const loads = countLoads(page)
    // The reloaded page is the new version: its files are there
    await page.route(SETTINGS_FILE, (route) => (loads() > 0 ? route.fallback() : route.abort()))
    await open(page, 'Settings')
    await expect(pageHeading(page)).toHaveText('Settings')
    await waitForPage(page)
    expect(loads()).toBe(1)
    expectOnly(consoleErrors, LOAD_ERRORS)
  })

  for (const [what, answer] of [
    ['fails', { abort: true }],
    // What Cloudflare sends for a missing file: index.html with status 200
    ['comes back as HTML', { status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>Scholara</title>' }],
  ] as const) {
    test(`if the file still ${what} after the reload, the student sees why`, async ({ page, consoleErrors }) => {
      await page.route(SETTINGS_FILE, (route) => ('abort' in answer ? route.abort() : route.fulfill(answer)))
      await openPage(page, '/')
      const loads = countLoads(page)
      await open(page, 'Settings')
      await expect(page.getByRole('alert')).toHaveText('Scholara was just updated. Reload to get the latest version.')
      await expect(errorHeading(page)).toBeVisible()
      await expect(page).toHaveURL(/\/settings$/)
      await expect(sidebar(page)).toBeVisible()
      expect(loads()).toBe(1)
      expectOnly(consoleErrors, LOAD_ERRORS)
    })
  }

  test('hovering a link to it does nothing', async ({ page, consoleErrors }) => {
    await openPage(page, '/')
    const loads = countLoads(page)
    await page.route(SETTINGS_FILE, (route) => route.abort())
    const failed = page.waitForEvent('requestfailed', (request) => SETTINGS_FILE.test(request.url()))
    await sidebar(page).getByRole('link', { name: 'Settings' }).hover()
    await failed
    await open(page, 'Assignments') // a page of its own: the app still works
    await expect(pageHeading(page)).toHaveText('Assignments')
    await waitForPage(page)
    expect(loads()).toBe(0)
    expectOnly(consoleErrors, LOAD_ERRORS)
  })

  test('with unsaved changes the student decides when to reload', async ({ page, consoleErrors }) => {
    await page.route(ASSIGNMENTS_FILE, (route) => route.abort())
    await openPage(page, '/settings')
    const loads = countLoads(page)
    await page.getByRole('textbox', { name: 'Major' }).fill('Data Science')
    await open(page, 'Assignments')
    await page.getByRole('dialog', { name: 'Leave without saving?' }).getByRole('button', { name: 'Leave without saving' }).click()
    await expect(page.getByRole('alert')).toHaveText('Scholara was just updated. Reload to get the latest version.')
    expect(loads()).toBe(0)

    await page.unroute(ASSIGNMENTS_FILE)
    await page.getByRole('button', { name: 'Reload' }).click()
    await expect(pageHeading(page)).toHaveText('Assignments')
    expectOnly(consoleErrors, LOAD_ERRORS)
  })

  test('without a connection it says so and doesn’t reload', async ({ page, consoleErrors }) => {
    await openPage(page, '/')
    const loads = countLoads(page)
    await page.route(SETTINGS_FILE, (route) => route.abort())
    await page.route((url) => url.pathname === '/', (route) => route.abort())
    await open(page, 'Settings')
    await expect(page.getByRole('alert')).toHaveText('This page couldn’t load. Check your connection and reload.')
    expect(loads()).toBe(0)
    expectOnly(consoleErrors, LOAD_ERRORS)
  })

  test.describe('signed out', () => {
    test.use({ signedIn: false })
    test('the sign-in page recovers the same way', async ({ page, consoleErrors }) => {
      await page.route(/\/assets\/LoginPage-[\w-]+\.js$/, (route) => route.abort())
      await page.goto('/login')
      await expect(page.getByRole('main').getByRole('alert')).toHaveText('Scholara was just updated. Reload to get the latest version.')
      expectOnly(consoleErrors, LOAD_ERRORS)
    })
  })
})

test('the build says which commit it is from', async ({ page }) => {
  await openPage(page, '/')
  await expect(page.locator('meta[name="app-version"]')).toHaveAttribute('content', /^[0-9a-f]{40}$/)
})
