import { NOW } from '../now'
import { expect, test } from './support/fixtures'

test('harness: the clock is frozen and the app loads signed in @smoke', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Good morning')
  await expect(page.getByText(NOW.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))).toBeVisible()
})
