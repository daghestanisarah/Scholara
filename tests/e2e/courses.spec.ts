/** Course management (D-059): Add course, Edit course, Delete course, and the Moodle rules (D-030). */
import { currentPath, hasHorizontalOverflow, navigateInApp, openPage, pageHeading, SIZES, toast } from './support/app'
import type { Locator } from '@playwright/test'
import { expect, test, type Page } from './support/fixtures'

const addDialog = (page: Page) => page.getByRole('dialog', { name: 'Add course' })
/** A colour swatch: the round label the student clicks (its radio is visually hidden). */
const swatch = (dialog: Locator, name: string) => dialog.locator('label').filter({ has: dialog.page().getByRole('radio', { name, exact: true }) })
const courseCard = (page: Page, code: string) => page.getByRole('main').getByRole('link', { name: new RegExp(`^${code} `) })

test('add a course with a class time, open it, edit it and delete it', async ({ page }) => {
  await openPage(page, '/courses')
  await expect(page.getByText('5 courses this semester')).toBeVisible()
  await page.getByRole('button', { name: 'Add course' }).click()
  const dialog = addDialog(page)
  await expect(dialog.getByRole('textbox', { name: 'Course code' })).toBeFocused()
  // The first colour no course uses yet is picked
  await expect(dialog.getByRole('radio', { name: 'Blue' })).not.toBeChecked()

  // Nothing filled in: the first field with a problem gets focus
  await dialog.getByRole('button', { name: 'Add course' }).click()
  await expect(dialog.getByText('Enter the course code, e.g. CS301.')).toBeVisible()
  await expect(dialog.getByText('Enter the course title.')).toBeVisible()
  await expect(dialog.getByRole('textbox', { name: 'Course code' })).toBeFocused()

  // A course the student already has
  await dialog.getByRole('textbox', { name: 'Course code' }).fill('cs301')
  await dialog.getByRole('textbox', { name: 'Title' }).fill('Intro to Programming')
  await dialog.getByRole('button', { name: 'Add course' }).click()
  await expect(dialog.getByText('You already have cs301.')).toBeVisible()

  await dialog.getByRole('textbox', { name: 'Course code' }).fill('CS101')
  await dialog.getByRole('spinbutton', { name: 'Credits' }).fill('4')
  await swatch(dialog, 'Blue').click()
  await expect(dialog.getByRole('radio', { name: 'Blue' })).toBeChecked()
  await dialog.getByRole('button', { name: 'Add class time' }).click()
  await dialog.getByRole('combobox', { name: 'Class 1: day' }).selectOption('sunday')
  await dialog.getByLabel('Starts').fill('12:00')
  await dialog.getByLabel('Ends').fill('11:00')
  await dialog.getByRole('button', { name: 'Add course' }).click()
  await expect(dialog.getByText('The class must end after it starts.')).toBeVisible()
  await dialog.getByLabel('Ends').fill('13:30')
  await dialog.getByRole('textbox', { name: 'Room (optional)' }).fill('B12')
  await dialog.getByRole('button', { name: 'Add course' }).click()

  await expect(toast(page, 'CS101 added.')).toBeVisible()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText('6 courses this semester')).toBeVisible()
  await expect(courseCard(page, 'CS101')).toContainText('Intro to Programming')

  // "Open" in the toast goes to its page; a course added here can be deleted
  await toast(page, 'CS101 added.').getByRole('button', { name: 'Open' }).click()
  await expect(pageHeading(page)).toHaveText('Intro to Programming')
  await expect(page.getByText('4 credits')).toBeVisible()

  await page.getByRole('button', { name: 'Edit course' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit CS101' })
  await expect(edit.getByRole('textbox', { name: 'Course code' })).toBeFocused()
  await expect(edit.getByRole('textbox', { name: 'Room (optional)' })).toHaveValue('B12')
  await expect(edit.getByRole('radio', { name: 'Blue' })).toBeChecked()
  await edit.getByRole('textbox', { name: 'Title' }).fill('Programming I')
  await edit.getByRole('textbox', { name: 'Instructor (optional)' }).fill('Dr. Haddad')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(toast(page, 'Course saved.')).toBeVisible()
  await expect(pageHeading(page)).toHaveText('Programming I')
  await expect(page.getByText('Dr. Haddad')).toBeVisible()

  await page.getByRole('button', { name: 'Delete course' }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete CS101?' })
  await expect(confirm).toContainText('Nothing else belongs to this course yet.')
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await confirm.getByRole('button', { name: 'Delete course' }).click()
  await expect(page).toHaveURL(/\/courses$/)
  await expect(toast(page, 'CS101 deleted.')).toBeVisible()
  await expect(page.getByText('5 courses this semester')).toBeVisible()
  await expect(courseCard(page, 'CS101')).toHaveCount(0)
})

test('the weekly study target: suggested from the credits, shown as the pace, edited (D-064)', async ({ page }) => {
  await openPage(page, '/courses?add=1')
  const dialog = addDialog(page)
  const target = dialog.getByRole('spinbutton', { name: 'Weekly study target (hours)' })
  await expect(target).toHaveValue('4.5')
  await expect(dialog).toContainText('Suggested: 1.5 h per credit. Change it to suit you.')
  await dialog.getByRole('spinbutton', { name: 'Credits' }).fill('0')
  await expect(target).toHaveValue('3')
  await expect(dialog).toContainText('Suggested: 3 h for a course without credits.')
  await dialog.getByRole('spinbutton', { name: 'Credits' }).fill('4')
  await expect(target).toHaveValue('6')

  await dialog.getByRole('textbox', { name: 'Course code' }).fill('CS101')
  await dialog.getByRole('textbox', { name: 'Title' }).fill('Intro to Programming')
  await target.fill('25')
  await dialog.getByRole('button', { name: 'Add course' }).click()
  await expect(dialog.getByText('Enter 0.5 to 20 hours, in half hours, e.g. 4.5.')).toBeVisible()
  await expect(target).toBeFocused()
  await target.fill('7.5')
  await dialog.getByRole('spinbutton', { name: 'Credits' }).fill('3') // the student's own number stays
  await expect(target).toHaveValue('7.5')
  await dialog.getByRole('button', { name: 'Add course' }).click()
  await expect(toast(page, 'CS101 added.')).toBeVisible()
  await expect(courseCard(page, 'CS101')).toContainText('0 of 7.5 hrs')

  await toast(page, 'CS101 added.').getByRole('button', { name: 'Open' }).click()
  const bar = page.getByRole('progressbar', { name: 'CS101 study hours this week' })
  await expect(bar).toHaveAttribute('aria-valuetext', /^0 of 7\.5 hours/)
  await page.getByRole('button', { name: 'Edit course' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit CS101' })
  await expect(edit.getByRole('spinbutton', { name: 'Weekly study target (hours)' })).toHaveValue('7.5')
  await edit.getByRole('spinbutton', { name: 'Weekly study target (hours)' }).fill('5')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(toast(page, 'Course saved.')).toBeVisible()
  await expect(bar).toHaveAttribute('aria-valuetext', /^0 of 5 hours/)

  // Settings compares all courses (25 h in the demo + 5 h) with 4 h × 7 days, as typed
  await navigateInApp(page, '/settings')
  const study = page.getByRole('region', { name: 'Study preferences' })
  await expect(study).toContainText('Your courses add up to 30 h a week; your study preferences allow about 28 h.')
  await study.getByRole('spinbutton', { name: 'Daily study target (hours)' }).fill('5')
  await expect(study).toContainText('allow about 35 h.')
  await study.getByRole('button', { name: 'Sunday' }).click()
  await expect(study).not.toContainText('Your courses add up to') // 30 h on both sides
  await study.getByRole('button', { name: 'Cancel' }).click()
})

test('a Moodle course: colour, class times and weekly target only, and no Delete', async ({ page }) => {
  await openPage(page, '/courses/course-cs301')
  await expect(page.getByRole('button', { name: 'Delete course' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Edit course' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit CS301' })
  await expect(edit).toContainText('From Moodle. Only the colour, class times and weekly target can be changed here.')
  for (const name of ['Course code', 'Title', 'Instructor (optional)', 'Description (optional)']) {
    await expect(edit.getByRole('textbox', { name })).toBeDisabled()
  }
  await expect(edit.getByRole('spinbutton', { name: 'Credits' })).toBeDisabled()
  await expect(edit.getByRole('radio', { checked: true })).toBeFocused()
  await swatch(edit, 'Rose').click()
  await edit.getByRole('button', { name: 'Remove class 1' }).click()
  await expect(edit.getByRole('spinbutton', { name: 'Weekly study target (hours)' })).toHaveValue('6') // the demo's
  await edit.getByRole('spinbutton', { name: 'Weekly study target (hours)' }).fill('8')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(toast(page, 'Course saved.')).toBeVisible()

  await expect(page.getByRole('main')).toContainText('/ 8 hrs')

  // The change shows wherever the course does
  await navigateInApp(page, '/courses/course-cs301')
  await page.getByRole('button', { name: 'Edit course' }).click()
  await expect(page.getByRole('dialog', { name: 'Edit CS301' }).getByRole('radio', { name: 'Rose' })).toBeChecked()
})

test('?add=1 opens Add course, and closing it cleans the address', async ({ page }) => {
  await openPage(page, '/courses?add=1')
  await expect(addDialog(page)).toBeVisible()
  await addDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(addDialog(page)).toHaveCount(0)
  expect(currentPath(page)).toBe('/courses')
})

test.describe('on a phone', () => {
  test.use({ viewport: SIZES.phone })
  test('the course form fits the screen', async ({ page }) => {
    await openPage(page, '/courses?add=1')
    await addDialog(page).getByRole('button', { name: 'Add class time' }).click()
    await expect(addDialog(page).getByRole('button', { name: 'Remove class 1' })).toBeVisible()
    expect(await hasHorizontalOverflow(page)).toBe(false)
    const box = await addDialog(page).boundingBox()
    expect(box!.width).toBeLessThanOrEqual(SIZES.phone.width)
  })
})

test('the top-bar search shows a course as just added, edited or deleted (no reload, no stale first results)', async ({ page }) => {
  const search = page.getByRole('combobox', { name: 'Search' })
  const results = page.getByRole('listbox', { name: 'Results for CS101' })
  /** The search's FIRST results after focusing: without the change signal they'd be the old index's. */
  const firstResults = async () => {
    await search.click()
    await search.fill('CS101')
    await expect(page.getByText('Searching…')).toHaveCount(0)
    await expect(results.or(page.getByText('No results for “CS101”')).first()).toBeVisible()
    const text = (await results.count()) > 0 ? await results.innerText() : ''
    await page.keyboard.press('Escape')
    await search.blur()
    return text
  }

  await openPage(page, '/courses')
  expect(await firstResults()).not.toContain('Intro to Programming') // loads the index
  await page.getByRole('button', { name: 'Add course' }).click()
  const dialog = addDialog(page)
  await dialog.getByRole('textbox', { name: 'Course code' }).fill('CS101')
  await dialog.getByRole('textbox', { name: 'Title' }).fill('Intro to Programming')
  await dialog.getByRole('button', { name: 'Add course' }).click()
  await expect(toast(page, 'CS101 added.')).toBeVisible()
  expect(await firstResults()).toContain('Intro to Programming')

  await toast(page, 'CS101 added.').getByRole('button', { name: 'Open' }).click()
  await page.getByRole('button', { name: 'Edit course' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit CS101' })
  await edit.getByRole('textbox', { name: 'Title' }).fill('Programming I')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(toast(page, 'Course saved.')).toBeVisible()
  const afterEdit = await firstResults()
  expect(afterEdit).toContain('Programming I')
  expect(afterEdit).not.toContain('Intro to Programming')

  await page.getByRole('button', { name: 'Delete course' }).click()
  await page.getByRole('dialog', { name: 'Delete CS101?' }).getByRole('button', { name: 'Delete course' }).click()
  await expect(toast(page, 'CS101 deleted.')).toBeVisible()
  expect(await firstResults()).not.toContain('Programming I')
})
