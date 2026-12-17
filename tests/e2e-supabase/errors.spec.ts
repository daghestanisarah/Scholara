/** A crash is reported to our own database, without anything personal (D-065). */
import { createAccount, deleteAccounts, expect, signIn, test } from './support'

test.afterAll(() => deleteAccounts())

test('a crashed page sends one cleaned report', async ({ page, consoleErrors }) => {
  const account = await createAccount('Crash')
  await page.route(/\/assets\/SettingsPage-[\w-]+\.js$/, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `export default function Broken() { throw new Error('test crash for ${account.email}') }`,
    }),
  )
  await signIn(page, account.email, account.password)
  const settings = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Settings' })
  const sent = page.waitForResponse((response) => response.url().includes('/rest/v1/error_reports') && response.request().method() === 'POST')
  await settings.click()
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible()
  const response = await sent
  expect(response.status()).toBe(201)
  const body = response.request().postDataJSON() as Record<string, string>
  expect(body).toMatchObject({ kind: 'render', message: 'Error: test crash for [email]', route: '/settings', app_version: expect.stringMatching(/^[0-9a-f]{40}$/) })
  expect(JSON.stringify(body)).not.toContain(account.email)

  expect(consoleErrors.filter((text) => !text.includes('test crash'))).toEqual([])
  consoleErrors.length = 0
})
