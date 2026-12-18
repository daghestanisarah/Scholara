/**
 * Light/dark × 1440, 1188, 1024 and 375 sweep: every route renders in the right theme with no sideways
 * scroll and no console errors (the fixture fails the test on any). Also the sign-in pages and the
 * pages that show the semester calendar once one is imported.
 */
import { APP_ROUTES, SIZES, THEMES, hasHorizontalOverflow, navigateInApp, openPage, overflowingElements, pageHeading, type SizeName } from './support/app'
import { importSampleCalendar } from './support/calendar'
import { expect, test } from './support/fixtures'

for (const theme of THEMES) {
  test.describe(`${theme} theme`, () => {
    test.use({ theme })
    // Each test opens many pages in a row
    test.describe.configure({ timeout: 120_000 })

    for (const size of Object.keys(SIZES) as SizeName[]) {
      test(`every app route at ${size} (${SIZES[size].width}px)`, async ({ page }) => {
        await page.setViewportSize(SIZES[size])
        for (const route of APP_ROUTES) {
          await openPage(page, route.path)
          await expect(pageHeading(page).first(), route.path).toHaveText(route.heading)
          await expect(page.locator('html'), route.path).toHaveAttribute('data-theme', theme)
          expect(await hasHorizontalOverflow(page), `sideways scroll on ${route.path}`).toBe(false)
        }
      })
    }

    test.describe('signed out', () => {
      test.use({ signedIn: false })

      test('sign-in pages at every size', async ({ page }) => {
        for (const size of Object.values(SIZES)) {
          await page.setViewportSize(size)
          for (const path of ['/login', '/signup', '/forgot-password']) {
            await page.goto(path)
            await expect(pageHeading(page)).toBeVisible()
            await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
            expect(await hasHorizontalOverflow(page), `sideways scroll on ${path} at ${size.width}px`).toBe(false)
          }
        }
      })
    })

    test('pages with a semester calendar at every size', async ({ page }) => {
      await importSampleCalendar(page)
      for (const path of ['/calendar', '/planner', '/', '/settings']) {
        await navigateInApp(page, path)
        for (const size of Object.values(SIZES)) {
          await page.setViewportSize(size)
          await expect(pageHeading(page).first()).toBeVisible()
          const overflow = await hasHorizontalOverflow(page)
          const wide = overflow ? await overflowingElements(page) : []
          expect(overflow, `sideways scroll on ${path} at ${size.width}px: ${wide.join('; ')}`).toBe(false)
        }
        await page.setViewportSize(SIZES.desktop)
      }
    })
  })
}
