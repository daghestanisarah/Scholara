/**
 * Supabase mode, step 3d (D-071): the profile photo and the imported calendar file are stored in
 * Storage and are still there after a reload. (Material files: `planner.spec.ts`.)
 */
import { fileURLToPath } from 'node:url'
import { accountClient, createAccount, deleteAccounts, expect, section, signIn, test } from './support'

const PHOTO = fileURLToPath(new URL('../e2e/files/photo.png', import.meta.url))
const ICS = fileURLToPath(new URL('../e2e/files/fall.ics', import.meta.url))

let account: Awaited<ReturnType<typeof createAccount>>

test.beforeAll(async () => {
  account = await createAccount('Hala')
})
test.afterAll(async () => {
  await deleteAccounts() // with the account's stored files
})

test('the profile photo is stored: still there after a reload, gone after Remove', async ({ page }) => {
  test.slow()
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')
  await page.goto('/settings')
  const profile = section(page, 'Profile')
  await profile.locator('input[type=file]').setInputFiles(PHOTO)
  await expect(profile.locator('img')).toHaveAttribute('src', /^blob:/)

  await page.reload()
  await expect(section(page, 'Profile').locator('img')).toHaveAttribute('src', /^blob:/)
  const db = await accountClient(account)
  const { data } = await db.from('profiles').select('avatar_path, avatar_url').single()
  expect(data).toEqual({ avatar_path: expect.stringMatching(new RegExp(`^${account.id}/avatar-.+\\.(webp|jpg)$`)), avatar_url: null })

  await section(page, 'Profile').getByRole('button', { name: 'Remove' }).click()
  await page.getByRole('dialog', { name: 'Remove your photo?' }).getByRole('button', { name: 'Remove photo' }).click()
  await expect(section(page, 'Profile').locator('img')).toHaveCount(0)
  expect((await db.storage.from('avatars').list(account.id)).data).toEqual([])
})

test('an imported calendar file is stored with the calendar: Settings downloads it', async ({ page }) => {
  test.slow()
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')
  await page.goto('/calendar/import')
  await page.locator('input[type=file]').setInputFiles(ICS)
  await page.getByRole('button', { name: 'Find important dates' }).click()
  await page.getByRole('button', { name: /^Save calendar/ }).click()
  await expect(page).toHaveURL((url) => url.pathname === '/calendar')

  await page.goto('/settings')
  const calendar = section(page, 'Semester calendar')
  await expect(calendar.getByRole('definition').nth(2)).toHaveText(/^fall\.ics, uploaded/)
  const download = page.waitForEvent('download')
  await calendar.getByRole('button', { name: 'Download file' }).click()
  expect((await download).suggestedFilename()).toBe('fall.ics')
})
