/** The notification bell (D-026, D-033): count, groups, filter, mark all read, links, keyboard. */
import { openPage } from './support/app'
import { expect, test } from './support/fixtures'

test('unread count, filter and mark all as read @smoke', async ({ page }) => {
  await openPage(page, '/')
  const bell = page.getByRole('button', { name: 'Notifications, 5 unread' })
  await bell.click()
  const panel = page.getByRole('region', { name: 'Notifications' })
  await expect(panel.getByRole('region', { name: 'Today' })).toBeVisible()
  await expect(panel.getByRole('region', { name: 'Earlier' })).toBeVisible()
  await panel.getByRole('button', { name: 'Unread 5' }).click()
  await expect(panel.getByRole('link', { name: /\(unread\)/ })).toHaveCount(5)
  await expect(panel.getByRole('link').filter({ hasNotText: '(unread)' }).filter({ hasText: 'Grade posted' })).toHaveCount(0)

  await panel.getByRole('button', { name: 'Mark all as read' }).click()
  await expect(page.getByRole('button', { name: 'Notifications' })).toBeVisible()
  await expect(panel.getByRole('link', { name: /\(unread\)/ })).toHaveCount(0)
})

test('a row opens its item; Escape closes and returns focus', async ({ page }) => {
  await openPage(page, '/')
  const bell = page.getByRole('button', { name: /^Notifications/ })
  await bell.click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('region', { name: 'Notifications' })).toBeHidden()
  await expect(bell).toBeFocused()

  await bell.click()
  await page.getByRole('region', { name: 'Notifications' }).getByRole('link', { name: /^Midterm in 6 days/ }).click()
  await expect(page).toHaveURL(/\/assignments\?item=exam-cs315-mid$/)
  await expect(page.getByRole('dialog')).toContainText('Midterm Exam')
  await expect(page.getByRole('button', { name: 'Notifications, 4 unread' })).toBeVisible()
})

test('Notification settings link', async ({ page }) => {
  await openPage(page, '/planner')
  await page.getByRole('button', { name: /^Notifications/ }).click()
  await page.getByRole('link', { name: 'Notification settings' }).click()
  await expect(page).toHaveURL(/\/settings#settings-notifications$/)
})
