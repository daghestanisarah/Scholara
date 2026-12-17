/**
 * Supabase mode, part 6 (D-062): a brand-new account with no courses. Every page says what to do
 * first, nothing shows another student's (demo) data, and no form is a dead end. The fixture also
 * fails a test on any console error.
 */
import { appPages, createAccount, deleteAccounts, expect, openAppPage, section, signIn, test, type Page } from './support'

let account: Awaited<ReturnType<typeof createAccount>>

test.beforeAll(async () => {
  account = await createAccount('Nour')
})
test.afterAll(async () => {
  await deleteAccounts()
})
test.beforeEach(async ({ page }) => {
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')
})

/** Values of the demo student that must never reach a real account. */
const DEMO_DATA = /Lina|Haddad|Northbridge|CS301|CS315|MATH250|moodle\.example\.edu|Fall 2026\b(?!”)/
/** What a missing value looks like when it slips into a text. */
const BROKEN_TEXT = /undefined|\bnull\b|NaN|Infinity|Invalid Date|\bfor \.|Unknown course/

const addCourseLink = (page: Page) => page.getByRole('dialog').getByRole('link', { name: 'Add a course' })

test('every page opens, with no demo data and no broken text', async ({ page }) => {
  test.slow()
  for (const { path, heading } of appPages()) {
    await openAppPage(page, path, heading)
    const text = await page.locator('body').innerText()
    expect(text.match(BROKEN_TEXT)?.[0], `broken text on ${path}`).toBeUndefined()
    // The search's hint and Settings' examples name a course code or semester on purpose
    expect(text.match(DEMO_DATA)?.[0], `demo data on ${path}`).toBeUndefined()
  }
})

test('the Overview, courses, planner and calendar say what to do first', async ({ page }) => {
  test.slow()
  let main = page.getByRole('main')
  await expect(main).toContainText('0 of 5 done')
  // No semester filled in yet: the sidebar shows the week alone, no empty line
  await expect(page.getByRole('complementary').first()).toContainText('Week 1')

  main = await openAppPage(page, '/courses', 'My Courses')
  await expect(main).toContainText('No courses yet')

  main = await openAppPage(page, '/planner', 'Study Planner')
  await expect(main).toContainText('Nothing to schedule yet')
  await expect(main).toContainText('Add your courses first.')
  await expect(main).not.toContainText('All caught up')

  main = await openAppPage(page, '/calendar', 'Semester calendar')
  await expect(main).toContainText('Important dates for this semester.')
  await expect(main).toContainText('No semester calendar yet')
})

test('Plan for me and the forms lead to “Add course” instead of an empty course list', async ({ page }) => {
  test.slow()
  await page.goto('/planner?plan=1')
  const plan = page.getByRole('dialog', { name: 'Plan for me' })
  await expect(plan).toContainText('Add your courses first, then their deadlines and exams.')
  await expect(plan.getByRole('button', { name: 'Suggest sessions' })).toBeDisabled()

  for (const [path, button] of [['/planner', 'Add session'], ['/planner', 'Add task'], ['/assignments', 'Add assignment'], ['/materials', 'Upload material']]) {
    await page.goto(path)
    await page.getByRole('main').getByRole('button', { name: button }).first().click()
    await expect(page.getByRole('dialog'), `${button} on ${path}`).toContainText('You have no courses yet.')
    await expect(addCourseLink(page)).toBeVisible()
  }
  await addCourseLink(page).click()
  await expect(page).toHaveURL(/\/courses/)
  await expect(page.getByRole('dialog', { name: 'Add course' })).toBeVisible()
})

test('the bell, the search, the AI Assistant and Settings', async ({ page }) => {
  test.slow()
  await page.getByRole('button', { name: 'Notifications', exact: true }).click()
  const bell = page.getByRole('region', { name: 'Notifications', exact: true })
  await expect(bell).toContainText('You\'re all caught up')
  await expect(bell.getByRole('button', { name: 'Mark all as read' })).toBeDisabled()
  await page.keyboard.press('Escape')

  const search = page.getByRole('combobox', { name: 'Search' })
  await search.fill('heaps')
  await expect(page.getByText('No results for “heaps”')).toBeVisible()
  await page.keyboard.press('Escape')

  const main = await openAppPage(page, '/assistant', 'AI Assistant')
  await expect(main).toContainText('No conversations yet')
  await expect(main).not.toContainText('until you reload the page') // conversations are saved here
  await page.getByRole('textbox').last().fill('What is a heap?')
  await page.keyboard.press('Enter')
  await expect(main.getByText(/^Demo response: no AI provider is connected yet/)).toBeVisible()
  await page.reload()
  await expect(main.getByText(/^Demo response: no AI provider is connected yet/)).toBeVisible()

  await openAppPage(page, '/settings', 'Settings')
  const moodle = section(page, 'Moodle connection')
  await expect(moodle).toContainText('Not connected')
  await expect(moodle).toContainText('Not set')
  await expect(section(page, 'Semester calendar')).toContainText('No calendar yet.')
  // The Moodle demo counts this student's own courses: none came from Moodle
  await moodle.getByRole('button', { name: 'Connect Moodle' }).click()
  const connect = page.getByRole('dialog', { name: 'Connect Moodle' })
  await connect.getByLabel('Moodle site address').fill('moodle.university.edu')
  await connect.getByLabel('Moodle username').fill('nour')
  await connect.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(moodle).toContainText('Never · 0 courses')
  await moodle.getByRole('button', { name: 'Sync now' }).click()
  await expect(moodle).toContainText('Just now · 0 courses')
})

test('importing a semester calendar: the dates and the current week are still there after a reload', async ({ page }) => {
  test.slow()
  const main = await openAppPage(page, '/calendar/import', 'Import your semester calendar')
  await main.getByRole('button', { name: 'Paste text instead' }).click()
  // Classes started 3 weeks before this week's Monday, so this is week 4
  const monday = new Date()
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 21)
  const date = monday.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  await main.getByRole('textbox').fill(`First day of classes: ${date}`)
  await main.getByRole('button', { name: 'Find important dates' }).click()
  await main.getByRole('button', { name: 'Save calendar (1)' }).click()
  await expect(page).toHaveURL(/\/calendar$/)
  const sidebar = page.getByRole('complementary').first()
  await expect(sidebar).toContainText('Week 4') // without a reload

  await page.reload()
  await expect(main).toContainText('All dates')
  await expect(main.getByText(/First day of classes/i).first()).toBeVisible()
  await expect(sidebar).toContainText('Week 4')

  const settings = await openAppPage(page, '/settings', 'Settings')
  const calendar = settings.getByRole('region', { name: 'Semester calendar' })
  await expect(calendar).toContainText('1 date')
  await expect(calendar).toContainText('Not set') // the semester's name isn't in the profile yet
  await calendar.getByRole('button', { name: 'Remove' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Remove/ }).click()
  await expect(calendar).toContainText('No calendar yet.')
  await expect(sidebar).toContainText('Week 1')
})
