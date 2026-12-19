/**
 * Supabase mode, step 3c (D-070): "Enter your semester dates" saves a calendar the student typed in,
 * and the semester's name, in one step; both are still there after a reload and in a new sign-in.
 */
import { accountClient, createAccount, deleteAccounts, expect, section, signIn, test, type Page } from './support'

let account: Awaited<ReturnType<typeof createAccount>>

test.beforeAll(async () => {
  account = await createAccount('Rana')
})
test.afterAll(async () => {
  await deleteAccounts()
})

const main = (page: Page) => page.getByRole('main')
const group = (page: Page, name: string) => main(page).getByRole('group', { name, exact: true })

test('typed in from the Overview, saved with the semester’s name, filled in again after a reload', async ({ page }) => {
  test.slow()
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')
  await main(page).getByRole('listitem').filter({ hasText: 'Semester calendar added' }).getByRole('link', { name: 'Enter dates' }).click()
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Enter your semester dates')

  const semester = group(page, 'The semester')
  await expect(semester.getByLabel('Semester name')).toHaveValue('') // a new account has none
  await semester.getByLabel('Semester name').fill('Spring 2027')
  await semester.getByLabel('First day').fill('2027-02-01')
  await semester.getByLabel('Last day').fill('2027-06-20')
  await group(page, 'Exams').getByLabel('Final exams').selectOption('Month only')
  await main(page).getByRole('button', { name: 'Add a break or holiday' }).click()
  const row = group(page, 'Break or holiday 1')
  await row.getByLabel('Type').selectOption('Holiday')
  await row.getByLabel('First day').fill('2027-05-01')
  await row.getByLabel('Name').fill('Labour Day')
  await main(page).getByRole('button', { name: 'Save dates' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved your semester dates.' })).toBeVisible()
  await expect(page).toHaveURL((url) => url.pathname === '/')

  // In the database: the student's own dates, no upload, the profile renamed
  const db = await accountClient(account)
  const { data: calendar } = await db.from('academic_calendars').select('semester, uploaded_at, file_name, edited_at').single()
  expect(calendar).toEqual({ semester: 'Spring 2027', uploaded_at: null, file_name: null, edited_at: expect.any(String) })
  const { data: events } = await db.from('academic_events').select('category, start_date, end_date, date_precision, source').order('start_date')
  expect(events).toEqual([
    { category: 'semester_start', start_date: '2027-02-01', end_date: null, date_precision: 'day', source: 'student' },
    { category: 'holiday', start_date: '2027-05-01', end_date: null, date_precision: 'day', source: 'student' },
    { category: 'final_period', start_date: '2027-06-01', end_date: '2027-06-30', date_precision: 'month', source: 'student' },
    { category: 'semester_end', start_date: '2027-06-20', end_date: null, date_precision: 'day', source: 'student' },
  ])
  const { data: profile } = await db.from('profiles').select('semester').single()
  expect(profile).toEqual({ semester: 'Spring 2027' })

  // After a reload: Settings shows it, and Edit dates opens filled in
  await page.goto('/settings')
  const summary = section(page, 'Semester calendar')
  await expect(summary.getByRole('definition').nth(0)).toHaveText('Spring 2027')
  await expect(summary.getByRole('definition').nth(1)).toHaveText('4 dates')
  await expect(summary.getByRole('definition').nth(2)).toHaveText(/^Entered by you, \d{1,2} \S+$/) // today, in the real time
  await summary.getByRole('link', { name: 'Edit dates' }).click()
  await expect(group(page, 'The semester').getByLabel('Last day')).toHaveValue('2027-06-20')
  await expect(group(page, 'Exams').getByLabel('Month')).toHaveValue('2027-06')
  await expect(group(page, 'Labour Day').getByLabel('Type')).toHaveValue('holiday')

  // A change saves over it
  await group(page, 'The semester').getByLabel('Last day').fill('2027-06-27')
  await main(page).getByRole('button', { name: 'Save dates' }).click()
  await expect(page).toHaveURL((url) => url.pathname === '/settings')
  await page.reload()
  await expect(section(page, 'Semester calendar').getByRole('definition').nth(1)).toHaveText('4 dates')
  const { data: end } = await db.from('academic_events').select('start_date').eq('category', 'semester_end').single()
  expect(end).toEqual({ start_date: '2027-06-27' })
})
