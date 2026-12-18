/**
 * The student's time zone, not the device's (D-068). The frozen NOW is Wed 9 Dec 2026 09:00 in Amman
 * (06:00 UTC): in Berlin that is 07:00 the same day, in Los Angeles Tue 8 Dec 22:00, in Auckland
 * 19:00. The demo student lives in Amman, so whatever the device's zone, the app shows Amman's day
 * and times, offers to switch (never on its own), and after a switch shows the new zone's.
 * Demo mode keeps changes in memory: after a switch the tests move with in-app links, not reloads.
 */
import type { Page } from '@playwright/test'
import { NOW } from '../now'
import { dateOnly } from '../dates'
import { navigateInApp, openPage, toast } from './support/app'
import { expect, test } from './support/fixtures'

const heading = (page: Page) => page.getByRole('heading', { level: 1 })
/** The Overview's date line above the greeting. */
const dateLine = (page: Page, text: string) => page.getByRole('main').getByText(text, { exact: true })
const profile = (page: Page) => page.getByRole('region', { name: 'Profile' })
const notice = (page: Page) => page.getByRole('status').filter({ hasText: 'Your device is set to' })

async function setTimeZoneInSettings(page: Page, zone: string) {
  await navigateInApp(page, '/settings')
  const field = page.getByLabel('Time zone')
  await field.fill(zone)
  await profile(page).getByRole('button', { name: 'Save changes' }).click()
  await expect(toast(page, 'Saved your profile.')).toBeVisible()
  await expect(field).toHaveValue(zone)
}

const DEVICES = [
  { zone: 'Europe/Berlin', city: 'Berlin', offset: 'GMT+1' },
  { zone: 'America/Los_Angeles', city: 'Los Angeles', offset: 'GMT−8' },
  { zone: 'Pacific/Auckland', city: 'Auckland', offset: 'GMT+13' },
] as const

for (const device of DEVICES) {
  test.describe(`a device in ${device.city}`, () => {
    test.use({ timezoneId: device.zone })

    test('shows Amman’s day and greeting, and says so in one calm line', async ({ page }) => {
      await openPage(page, '/')
      await expect(dateLine(page, 'Wednesday, 9 December 2026')).toBeVisible()
      await expect(heading(page)).toHaveText(/^Good morning/)
      await expect(notice(page)).toContainText(`Your device is set to ${device.city} (${device.offset}). Scholara uses Amman (GMT+3).`)
      await expect(notice(page).getByRole('button', { name: `Use ${device.city}` })).toBeVisible()
      await expect(notice(page).getByRole('button', { name: 'Keep Amman' })).toBeVisible()
    })
  })
}

test.describe('the notice', () => {
  test.use({ timezoneId: 'America/Los_Angeles' })

  test('"Keep Amman" hides it on this device, also after a reload and in Settings', async ({ page }) => {
    await openPage(page, '/')
    await notice(page).getByRole('button', { name: 'Keep Amman' }).click()
    await expect(notice(page)).toHaveCount(0)
    await page.reload()
    await expect(heading(page)).toHaveText(/^Good morning/)
    await expect(notice(page)).toHaveCount(0)
    await navigateInApp(page, '/settings')
    await expect(notice(page)).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('scholara-time-zone-kept'))).toBe('America/Los_Angeles')
  })

  test('"Use Los Angeles" switches: the Overview shows Tuesday evening there', async ({ page }) => {
    await openPage(page, '/')
    await notice(page).getByRole('button', { name: 'Use Los Angeles' }).click()
    await expect(toast(page, 'Saved. Scholara now uses Los Angeles (GMT−8).')).toBeVisible()
    await expect(dateLine(page, 'Tuesday, 8 December 2026')).toBeVisible()
    await expect(heading(page)).toHaveText(/^Good evening/)
    await expect(notice(page)).toHaveCount(0)
    await navigateInApp(page, '/settings')
    await expect(page.getByLabel('Time zone')).toHaveValue('America/Los_Angeles')
  })

  test('a deadline at 23:59 in Amman today is due tomorrow once the student is in Los Angeles', async ({ page }) => {
    await openPage(page, '/assignments')
    await page.getByRole('main').getByRole('button', { name: 'Add assignment' }).click()
    const form = page.getByRole('dialog', { name: 'Add assignment' })
    await form.getByRole('textbox', { name: 'Title' }).fill('Lab 8: Tries')
    await form.getByRole('combobox', { name: 'Course' }).selectOption({ index: 1 })
    await form.getByRole('combobox', { name: 'Type' }).selectOption({ index: 1 })
    await form.getByRole('textbox', { name: 'Due date' }).fill(dateOnly(NOW))
    await form.getByRole('combobox', { name: 'Complexity' }).selectOption({ label: 'Low' })
    await form.getByRole('button', { name: 'Add assignment' }).click()
    const row = page.getByRole('main').getByRole('listitem').filter({ hasText: 'Lab 8: Tries' })
    await expect(row).toContainText('Due today') // 23:59 on 9 Dec in Amman

    // 9 Dec 23:59 in Amman = 9 Dec 12:59 in Los Angeles, where it is still 8 Dec 22:00
    await setTimeZoneInSettings(page, 'America/Los_Angeles')
    await navigateInApp(page, '/assignments')
    await expect(row).toContainText('Due tomorrow')
    await row.getByRole('button').first().click()
    await expect(page.getByRole('dialog', { name: 'Lab 8: Tries' })).toContainText('12:59')
  })
})

test.describe('Settings → Profile → Time zone', () => {
  test('shows the zone, refuses one that isn’t in the list, saves one that is', async ({ page }) => {
    await openPage(page, '/settings')
    const field = page.getByLabel('Time zone')
    await expect(field).toHaveValue('Asia/Amman')
    await expect(notice(page)).toHaveCount(0) // device and profile agree
    await field.fill('Mars/Olympus')
    await profile(page).getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByText('Choose a time zone from the list.')).toBeVisible()
    await expect(field).toBeFocused()
    await field.fill('Pacific/Auckland')
    await profile(page).getByRole('button', { name: 'Save changes' }).click()
    await expect(toast(page, 'Saved your profile.')).toBeVisible()
    // The device (Amman) now differs from the profile: the notice offers the way back
    await expect(notice(page)).toContainText('Your device is set to Amman (GMT+3). Scholara uses Auckland (GMT+13).')
    await navigateInApp(page, '/')
    await expect(dateLine(page, 'Wednesday, 9 December 2026')).toBeVisible()
    await expect(heading(page)).toHaveText(/^Good evening/) // 19:00 in Auckland
  })
})

test.describe('a daylight-saving change', () => {
  test.use({ timezoneId: 'Europe/Berlin' })

  test('a session on the day Berlin moves to summer time keeps the time it was given', async ({ page }) => {
    await openPage(page, '/')
    await notice(page).getByRole('button', { name: 'Use Berlin' }).click()
    await expect(toast(page, 'Saved. Scholara now uses Berlin (GMT+1).')).toBeVisible()
    await navigateInApp(page, '/planner?week=2027-03-22')
    await page.getByRole('main').getByRole('button', { name: 'Add session' }).click()
    const form = page.getByRole('dialog', { name: 'Add study session' })
    await form.getByRole('combobox', { name: 'Course' }).selectOption({ index: 1 })
    await form.getByRole('textbox', { name: 'Topic' }).fill('Summer time')
    await form.getByRole('textbox', { name: 'Date' }).fill('2027-03-28') // clocks jump from 02:00 to 03:00
    await form.getByRole('textbox', { name: 'Start time' }).fill('18:00')
    await form.getByRole('combobox', { name: 'Duration' }).selectOption({ label: '1 h' })
    await form.getByRole('button', { name: 'Add session' }).click()
    await expect(toast(page, 'Added “Summer time” on Sun 28 Mar, 18:00–19:00.')).toBeVisible()
  })
})

test.describe('a 12-hour locale', () => {
  test.use({ locale: 'en-US' })

  test('dates and times follow the browser’s locale', async ({ page }) => {
    await openPage(page, '/')
    await expect(dateLine(page, 'Wednesday, December 9, 2026')).toBeVisible()
    await expect(page.getByRole('main')).toContainText(/\d{1,2}:\d{2}\s?[AP]M/)
    await navigateInApp(page, '/planner')
    await expect(page.getByRole('main')).toContainText(/\d{1,2}:\d{2}\s?[AP]M/)
  })
})
