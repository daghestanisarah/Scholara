/**
 * "Enter your semester dates" (D-070): the calendar typed in by hand, from the Overview checklist,
 * the import page and Settings. The demo student starts without a calendar (semester "Fall 2026").
 */
import { navigateInApp, openPage, toast, waitForPage } from './support/app'
import { importSampleCalendar, SAMPLE_DATE_COUNT } from './support/calendar'
import { expect, test, type Page } from './support/fixtures'

const main = (page: Page) => page.getByRole('main')
const group = (page: Page, name: string) => main(page).getByRole('group', { name, exact: true })
const settingsSection = (page: Page) => page.getByRole('region', { name: 'Semester calendar' })

/** The Settings → Semester calendar summary: semester, number of dates, source. */
async function expectSummary(page: Page, semester: string, dates: string, source: RegExp | string) {
  await navigateInApp(page, '/settings')
  const summary = settingsSection(page)
  await expect(summary.getByRole('definition').nth(0)).toHaveText(semester)
  await expect(summary.getByRole('definition').nth(1)).toHaveText(dates)
  await expect(summary.getByRole('definition').nth(2)).toHaveText(source)
}

test.describe('enter your semester dates', () => {
  // Fills a long form, then checks two or three pages
  test.describe.configure({ timeout: 60_000 })

  test('from the Overview checklist: the whole semester typed in, saved as the student’s own calendar @smoke', async ({ page }) => {
    await openPage(page, '/')
    const step = main(page).getByRole('listitem').filter({ hasText: 'Semester calendar added' })
    await expect(step).toContainText('(not done)')
    await step.getByRole('link', { name: 'Enter dates' }).click()
    await expect(page).toHaveURL(/\/calendar\/dates$/)
    await waitForPage(page)

    const semester = group(page, 'The semester')
    await expect(semester.getByLabel('Semester name')).toHaveValue('Fall 2026') // from the profile
    await semester.getByLabel('Semester name').fill('Spring 2027')
    await semester.getByLabel('First day').fill('2027-02-01')
    await semester.getByLabel('Last day').fill('2027-06-20')

    const classes = group(page, 'Classes')
    await classes.getByLabel('Classes start (optional)').fill('2027-02-08')
    await classes.getByLabel('Classes end').selectOption('Number of teaching weeks')
    await classes.getByLabel('Teaching weeks').fill('15')
    await expect(main(page).getByText('Classes end on 23 May.')).toBeVisible()

    const exams = group(page, 'Exams')
    await exams.getByLabel('Midterm exams').selectOption('Week')
    // Week 1 is the week classes start
    await expect(exams.getByLabel('Teaching week').locator('option').first()).toHaveText(/^Week 1 · 8\s–\s14 Feb$/)
    await exams.getByLabel('Teaching week').selectOption('8')
    await exams.getByLabel('Final exams').selectOption('Month only')
    await expect(exams.getByLabel('Month')).toHaveValue('2027-06') // the month the semester ends

    await main(page).getByRole('button', { name: 'Add a break or holiday' }).click()
    const row = group(page, 'Break or holiday 1')
    await row.getByLabel('First day').fill('2027-04-05')
    await row.getByLabel('Last day (optional)').fill('2027-04-09')
    await row.getByLabel('Name').fill('Spring break') // the row is called by its name from now on
    await expect(group(page, 'Spring break')).toBeVisible()

    // No calendar yet: nothing to replace
    await expect(main(page).getByText(/Saving replaces/)).toHaveCount(0)
    await main(page).getByRole('button', { name: 'Save dates' }).click()
    await expect(toast(page, 'Saved your semester dates.')).toBeVisible()
    await expect(page).toHaveURL(/\/$/) // back to where it was opened
    await expect(main(page).getByRole('listitem').filter({ hasText: 'Semester calendar added' })).toContainText('(done)')

    // Start, end, classes start and end, midterms, finals, the break: typed in, not uploaded
    await expectSummary(page, 'Spring 2027', '7 dates', 'Entered by you, 9 Dec')
    await expect(page.getByRole('region', { name: 'Profile' }).getByLabel('Semester')).toHaveValue('Spring 2027')

    // Edit dates opens the form filled in; the classes end is now its date
    await settingsSection(page).getByRole('link', { name: 'Edit dates' }).click()
    await waitForPage(page)
    await expect(group(page, 'The semester').getByLabel('First day')).toHaveValue('2027-02-01')
    await expect(group(page, 'Classes').getByLabel('Classes end')).toHaveValue('date')
    await expect(group(page, 'Classes').getByLabel('Last day of classes')).toHaveValue('2027-05-23')
    await expect(group(page, 'Exams').getByLabel('Teaching week')).toHaveValue('8')
    await expect(group(page, 'Spring break').getByLabel('Last day (optional)')).toHaveValue('2027-04-09')
    await expect(main(page).getByText('Saving replaces your current calendar (7 dates).')).toBeVisible()
    await main(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(page).toHaveURL(/\/settings#settings-calendar$/)
  })

  test('the checks: required fields, the order of the dates, breaks inside the semester', async ({ page }) => {
    await openPage(page, '/calendar/dates')
    const semester = group(page, 'The semester')
    await semester.getByLabel('Semester name').fill('')
    await main(page).getByRole('button', { name: 'Save dates' }).click()
    await expect(semester.getByLabel('Semester name')).toBeFocused()
    await expect(semester).toContainText('Enter the semester’s name, e.g. “Fall 2026”.')
    await expect(semester).toContainText('Choose the first day of the semester.')
    await expect(semester).toContainText('Choose the last day of the semester.')

    await semester.getByLabel('Semester name').fill('Spring 2027')
    await semester.getByLabel('First day').fill('2027-02-01')
    await semester.getByLabel('Last day').fill('2027-01-20')
    await expect(semester).toContainText('The semester has to end after it starts.')
    await semester.getByLabel('Last day').fill('2027-06-20')
    await expect(semester.getByLabel('Last day')).not.toHaveAttribute('aria-invalid')

    const exams = group(page, 'Exams')
    await exams.getByLabel('Final exams').selectOption('Date range')
    await exams.getByLabel('First day').fill('2027-06-14')
    await exams.getByLabel('Last day').fill('2027-06-27')
    await main(page).getByRole('button', { name: 'Add a break or holiday' }).click()
    const row = group(page, 'Break or holiday 1')
    await row.getByLabel('First day').fill('2027-07-01')
    await row.getByLabel('Name').fill('Eid')
    await main(page).getByRole('button', { name: 'Save dates' }).click()
    await expect(exams.getByLabel('First day')).toBeFocused()
    await expect(exams).toContainText('The final exams have to fall within the semester.')
    await expect(group(page, 'Eid')).toContainText('Breaks and holidays fall within the semester (from 1 Feb to 20 Jun).')

    // Removing the break and fixing the finals saves
    await group(page, 'Eid').getByRole('button', { name: 'Remove Eid' }).click()
    await exams.getByLabel('Last day').fill('2027-06-20')
    await main(page).getByRole('button', { name: 'Save dates' }).click()
    await expect(toast(page, 'Saved your semester dates.')).toBeVisible()
    await expect(page).toHaveURL(/\/calendar$/)
  })

  test('over an imported calendar: filled in from it; the dates it doesn’t cover and the upload stay', async ({ page }) => {
    await importSampleCalendar(page)
    await navigateInApp(page, '/settings')
    await settingsSection(page).getByRole('link', { name: 'Edit dates' }).click()
    await waitForPage(page)

    await expect(group(page, 'The semester').getByLabel('First day')).not.toHaveValue('')
    await expect(group(page, 'Exams').getByLabel('Midterm exams')).toHaveValue('month')
    await expect(group(page, 'Winter break')).toBeVisible()
    await expect(group(page, 'Public holiday (no classes)')).toBeVisible()
    // Add/drop, withdrawal and registration aren't in the form
    await expect(main(page).getByText(`Saving replaces your current calendar (${SAMPLE_DATE_COUNT} dates). 3 dates this form doesn’t cover stay as they are.`)).toBeVisible()

    await group(page, 'Public holiday (no classes)').getByRole('button', { name: 'Remove Public holiday (no classes)' }).click()
    await main(page).getByRole('button', { name: 'Save dates' }).click()
    await expect(toast(page, 'Saved your semester dates.')).toBeVisible()
    await expectSummary(page, 'Fall 2026', `${SAMPLE_DATE_COUNT - 1} dates`, 'calendar.pdf, uploaded 9 Dec · edited 9 Dec')
  })

  test('the empty Semester calendar page links straight to it, next to the import', async ({ page }) => {
    await openPage(page, '/calendar')
    // The empty state's row of actions (the header has its own import link)
    const actions = main(page).locator('div').filter({ has: page.getByRole('link', { name: 'Enter the dates yourself' }) }).last()
    await expect(actions.getByRole('link', { name: 'Import calendar' })).toBeVisible()
    await actions.getByRole('link', { name: 'Enter the dates yourself' }).click()
    await expect(page).toHaveURL(/\/calendar\/dates$/)
    await waitForPage(page)
    await main(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(page).toHaveURL(/\/calendar$/)
  })

  test('the import page offers it; leaving with changes asks first', async ({ page }) => {
    await openPage(page, '/calendar/import')
    await main(page).getByRole('link', { name: 'Enter the dates yourself' }).click()
    await expect(page).toHaveURL(/\/calendar\/dates$/)
    await waitForPage(page)
    await group(page, 'The semester').getByLabel('First day').fill('2027-02-01')

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Overview' }).click()
    const dialog = page.getByRole('dialog', { name: 'Leave without saving?' })
    await dialog.getByRole('button', { name: 'Stay on this page' }).click()
    await expect(group(page, 'The semester').getByLabel('First day')).toHaveValue('2027-02-01')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Overview' }).click()
    await dialog.getByRole('button', { name: 'Leave without saving' }).click()
    await expect(page).toHaveURL(/\/$/)
  })
})
