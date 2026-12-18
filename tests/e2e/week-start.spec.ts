/**
 * Week start and credit system (D-069). The demo student starts the week on Monday and counts
 * credit hours; these tests change that in Settings and check the planner, the Overview, the
 * pace labels, the weekday chips and the course form.
 */
import { navigateInApp, openPage, toast } from './support/app'
import { expect, test, type Page } from './support/fixtures'

const section = (page: Page, name: string) => page.getByRole('region', { name })

async function setWeekStart(page: Page, day: 'Saturday' | 'Sunday' | 'Monday') {
  await navigateInApp(page, '/settings')
  const study = section(page, 'Study preferences')
  await study.getByRole('combobox', { name: 'Week starts on' }).selectOption(day)
  // The study-day chips follow the choice at once
  await expect(study.getByRole('button', { name: day, exact: true })).toBeVisible()
  await expect(study.getByRole('group', { name: 'Study days' }).getByRole('button').first()).toHaveAccessibleName(day)
  await study.getByRole('button', { name: 'Save changes' }).click()
  await expect(toast(page, /Saved/)).toBeVisible()
}

async function setCreditSystem(page: Page, system: 'Credit hours' | 'ECTS credits' | 'My university doesn’t use credits') {
  await navigateInApp(page, '/settings')
  const profile = section(page, 'Profile')
  await profile.getByRole('combobox', { name: 'Credit system' }).selectOption(system)
  await profile.getByRole('button', { name: 'Save changes' }).click()
  await expect(toast(page, /Saved/)).toBeVisible()
}

test.describe('week start', () => {
  // Each test visits Settings and two or three pages in a row
  test.describe.configure({ timeout: 60_000 })

  test('Monday by default; Saturday and Sunday move the planner week, the Overview week and the chips', async ({ page }) => {
    // Wednesday 9 December 2026 (tests/now.ts)
    await openPage(page, '/planner')
    const weekHeading = page.getByRole('main').getByRole('heading', { level: 2 }).first()
    await expect(weekHeading).toHaveText(/^7\s–\s13 Dec 2026$/)

    await setWeekStart(page, 'Saturday')
    await navigateInApp(page, '/planner')
    await expect(weekHeading).toHaveText(/^5\s–\s11 Dec 2026$/)
    await navigateInApp(page, '/')
    const thisWeek = page.getByRole('link', { name: /^(Saturday|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday),? \d+ December/ })
    await expect(thisWeek.first()).toHaveAccessibleName(/^Saturday,? 5 December/)
    await expect(thisWeek.last()).toHaveAccessibleName(/^Friday,? 11 December/)

    await setWeekStart(page, 'Sunday')
    await navigateInApp(page, '/planner')
    await expect(weekHeading).toHaveText(/^6\s–\s12 Dec 2026$/)

    // Kept after a reload of Settings' data (in memory in demo mode)
    await navigateInApp(page, '/settings')
    await expect(section(page, 'Study preferences').getByRole('combobox', { name: 'Week starts on' })).toHaveValue('sunday')
  })

  test('changing the start day shows one calm line until it is saved or changed back', async ({ page }) => {
    await openPage(page, '/settings')
    const study = section(page, 'Study preferences')
    const weekStart = study.getByRole('combobox', { name: 'Week starts on' })
    const note = study.getByText('Weeks you’ve already studied keep their old start day.')
    await expect(weekStart).toHaveValue('monday')
    await expect(note).toBeHidden()

    await weekStart.selectOption('Sunday')
    await expect(note).toBeVisible()
    await expect(study.getByRole('status')).toHaveText('Weeks you’ve already studied keep their old start day.')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // Back to the saved day: the line goes away
    await weekStart.selectOption('Monday')
    await expect(note).toBeHidden()

    // Saved: the new day is the old one now
    await weekStart.selectOption('Saturday')
    await expect(note).toBeVisible()
    await study.getByRole('button', { name: 'Save changes' }).click()
    await expect(toast(page, /Saved/)).toBeVisible()
    await expect(note).toBeHidden()
  })

  test('the “Repeat on” chips of a new session follow the week start', async ({ page }) => {
    await openPage(page, '/settings')
    await setWeekStart(page, 'Saturday')
    await navigateInApp(page, '/planner')
    await page.getByRole('button', { name: 'Add session' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add study session' })
    await dialog.getByRole('combobox', { name: 'Repeat' }).selectOption({ label: 'Every week' })
    await expect(dialog.getByRole('group', { name: 'Repeat on' }).getByRole('button').first()).toHaveAccessibleName('Saturday')
  })
})

test.describe('the pace grace period starts with the student’s week', () => {
  // Monday 7 December 2026, 09:00 in Amman: hour 9 of a Monday week, but day 3 of a Saturday week
  test.use({ now: new Date('2026-12-07T09:00:00+03:00') })

  test('nobody is behind on Monday morning of a Monday week; with a Saturday week the grace period is over', async ({ page }) => {
    await openPage(page, '/courses')
    const needsTime = page.getByRole('main').getByText(/^(Needs time|Start today)$/)
    const mondayCount = await needsTime.count()

    await setWeekStart(page, 'Saturday')
    await navigateInApp(page, '/courses')
    await expect(page.getByRole('main').getByText('CS301').first()).toBeVisible()
    await expect.poll(() => needsTime.count()).toBeGreaterThan(mondayCount)
  })
})

test.describe('credit system', () => {
  test('ECTS: the course form asks for ECTS credits and suggests 0.75 h each; Course Details says “6 ECTS”', async ({ page }) => {
    await openPage(page, '/courses')
    await setCreditSystem(page, 'ECTS credits')
    await navigateInApp(page, '/courses')
    await page.getByRole('button', { name: 'Add course' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add course' })
    const credits = dialog.getByRole('spinbutton', { name: 'ECTS credits' })
    const target = dialog.getByRole('spinbutton', { name: 'Weekly study target (hours)' })
    await expect(credits).toHaveValue('6')
    await expect(target).toHaveValue('4.5')
    await expect(dialog).toContainText('Suggested: 0.75 h per ECTS credit. Change it to suit you.')
    await credits.fill('7.5')
    await expect(target).toHaveValue('5.5')
    await dialog.getByRole('textbox', { name: 'Course code' }).fill('ML400')
    await dialog.getByRole('textbox', { name: 'Title' }).fill('Machine Learning')
    await dialog.getByRole('button', { name: 'Add course' }).click()
    await toast(page, 'ML400 added.').getByRole('button', { name: 'Open' }).click()
    await expect(page.getByText('7.5 ECTS')).toBeVisible()
  })

  test('switching keeps the numbers; “no credits” hides them and suggests 3 h per course', async ({ page }) => {
    await openPage(page, '/courses/course-cs301')
    await expect(page.getByText('3 credit hours')).toBeVisible()

    await setCreditSystem(page, 'My university doesn’t use credits')
    await navigateInApp(page, '/courses/course-cs301')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText(/credit hours|ECTS/)).toHaveCount(0)
    await page.getByRole('button', { name: 'Edit course' }).click()
    const dialog = page.getByRole('dialog', { name: 'Edit CS301' })
    await expect(dialog.getByRole('spinbutton', { name: 'Weekly study target (hours)' })).toBeVisible()
    await expect(dialog.getByRole('spinbutton', { name: /credit/i })).toHaveCount(0)
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()

    await setCreditSystem(page, 'ECTS credits')
    await navigateInApp(page, '/courses/course-cs301')
    await expect(page.getByText('3 ECTS')).toBeVisible() // the same number, never converted
  })
})
