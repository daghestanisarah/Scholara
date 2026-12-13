/** Theme (D-027): profile menu switch, stored per browser, System follows the device, no flash. */
import { openPage } from './support/app'
import { expect, test } from './support/fixtures'

test('switch from the profile menu; it is remembered @smoke', async ({ page }) => {
  await openPage(page, '/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: /^Account menu for/ }).click()
  await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test.describe('System', () => {
  test.use({ theme: 'system', colorScheme: 'dark' })

  test('follows the device, also when it changes', async ({ page }) => {
    await openPage(page, '/settings')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.emulateMedia({ colorScheme: 'light' })
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  })
})

test.describe('dark from the start', () => {
  test.use({ theme: 'dark' })

  test('the first paint is already dark (no flash)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'commit' })
    await page.waitForFunction(() => document.documentElement.dataset.theme !== undefined)
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark')
  })
})
