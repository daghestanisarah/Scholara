/**
 * Supabase mode, part 5 (D-061): the Study Planner and Study Materials save to the database.
 * "Plan for me" accept → reload → still there (and not suggested again); a repeating session's
 * batch and its Undo; a material's link, note and estimate edit survive a reload, while an uploaded
 * file is only in this tab: after a reload the page says so calmly. Real time, like the other
 * supabase-mode tests.
 */
import { fileURLToPath } from 'node:url'
import { addDays, dateOnly, weekday } from '../dates'
import { accountClient, addCourse, createAccount, deleteAccounts, expect, signIn, test, type Page } from './support'

const LECTURE_PDF = fileURLToPath(new URL('../e2e/files/lecture-12.pdf', import.meta.url))

test.afterAll(async () => {
  await deleteAccounts()
})

/** The first results the top-bar search shows for `query` right after it is focused. */
async function searchFor(page: Page, query: string) {
  const search = page.getByRole('combobox', { name: 'Search' })
  await search.click()
  await search.fill(query)
  return page.getByRole('listbox', { name: `Results for ${query}` })
}

async function closeSearch(page: Page) {
  await page.keyboard.press('Escape')
  await page.getByRole('combobox', { name: 'Search' }).blur()
}

test('Plan for me: an accepted suggestion is still there after a reload and isn’t suggested again', async ({ page }) => {
  test.slow() // several reloads against the local stack
  const account = await createAccount('Rana')
  const client = await accountClient(account)
  const courseId = await addCourse(client, 'CS101', 'Intro to Programming')
  const { error } = await client.from('assignments').insert({
    course_id: courseId, title: 'Sorting lab', type: 'lab', due_date: addDays(new Date(), 8).toISOString(), complexity: 'medium', priority: 'medium', estimated_hours: 4,
  })
  expect(error).toBeNull()
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')

  const panel = page.getByRole('complementary').filter({ has: page.getByRole('heading', { name: 'Suggested by Scholara' }) })
  const items = panel.getByRole('article')
  /** Two weeks, so there is time left whatever day the test runs. */
  const openPlan = async () => {
    await page.getByRole('button', { name: 'Plan for me' }).click()
    const dialog = page.getByRole('dialog', { name: 'Plan for me' })
    await dialog.getByRole('button', { name: 'Next 2 weeks' }).click()
    return dialog
  }

  await page.goto('/planner')
  let dialog = await openPlan()
  await expect(dialog.getByTestId('plan-summary')).toHaveText('1 assignment, about 4 h')
  await dialog.getByRole('button', { name: 'Suggest sessions' }).click()
  await expect(items.first()).toBeVisible()
  const suggested = await items.count()
  expect(suggested).toBeGreaterThan(1)
  const accept = panel.getByRole('button', { name: /^Accept: / }).first()
  // "Accept: Suggested: CS101 Sorting lab, part 1 of 4, Thursday 17 December 17:00 to 18:00"
  const acceptedTime = /\w+ \d+ \w+ \d\d:\d\d to \d\d:\d\d$/.exec((await accept.getAttribute('aria-label')) ?? (await accept.innerText()))?.[0]
  expect(acceptedTime).toBeDefined()
  await accept.click()
  await expect(page.getByText(`Added “Sorting lab, part 1 of ${suggested}” to your plan.`)).toBeVisible()
  await expect(items).toHaveCount(suggested - 1)

  // After a reload it is a saved session, marked as Scholara's with the reason…
  await page.reload()
  await (await searchFor(page, 'Sorting lab')).getByRole('option', { name: /Sorting lab.*Planned/ }).click()
  const details = page.getByRole('dialog', { name: `Sorting lab, part 1 of ${suggested}` })
  await expect(details).toContainText(/Suggested by Scholara: .*Due /)
  await page.keyboard.press('Escape')

  // …and running again suggests only the rest
  dialog = await openPlan()
  await dialog.getByRole('button', { name: 'Suggest sessions' }).click()
  await expect(items).toHaveCount(suggested - 1)
  await expect(panel.getByRole('button', { name: new RegExp(`^Accept: .*${acceptedTime}`) })).toHaveCount(0)

  // Accept all, reload: nothing is left to suggest, and every session was saved once
  await panel.getByRole('button', { name: 'Accept all' }).click()
  await expect(page.getByText(/^Added \d+ sessions? to your plan\.$/)).toBeVisible()
  await page.reload()
  dialog = await openPlan()
  await expect(dialog.getByRole('button', { name: 'Suggest sessions' })).toBeDisabled()
  const { data } = await client.from('study_sessions').select('starts_at, is_auto_generated, reason')
  expect(data).toHaveLength(suggested)
  expect(new Set(data?.map((row) => row.starts_at)).size).toBe(suggested)
  expect(data?.every((row) => row.is_auto_generated && row.reason)).toBe(true)
})

test('a repeating session: saved for every week, changed from one day on, undone; the search follows', async ({ page }) => {
  test.slow()
  const account = await createAccount('Yara')
  await addCourse(await accountClient(account), 'CS101', 'Intro to Programming')
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')
  await page.goto('/planner')

  await searchFor(page, 'Weekly loops') // loads the search before anything is added
  await expect(page.getByText('No results for “Weekly loops”')).toBeVisible()
  await closeSearch(page)

  await page.getByRole('main').getByRole('button', { name: 'Add session' }).click()
  const form = page.getByRole('dialog', { name: 'Add study session' })
  await form.getByRole('combobox', { name: 'Course' }).selectOption({ label: 'CS101 · Intro to Programming' })
  await form.getByRole('textbox', { name: 'Topic' }).fill('Weekly loops')
  await form.getByRole('textbox', { name: 'Date' }).fill(dateOnly(weekday(7, new Date())))
  await form.getByRole('textbox', { name: 'Start time' }).fill('09:00')
  await form.getByRole('combobox', { name: 'Repeat' }).selectOption({ label: 'Every week' })
  await form.getByRole('textbox', { name: 'Until' }).fill(dateOnly(weekday(28, new Date())))
  await form.getByRole('button', { name: /^(Add sessions|Create anyway)$/ }).click()
  await expect(page.getByText(/^Added 4 sessions of “Weekly loops”/)).toBeVisible()
  await expect((await searchFor(page, 'Weekly loops')).getByRole('option', { name: /Weekly loops.*Repeats/ })).toBeVisible()
  await closeSearch(page)

  // After a reload: the second week's occurrence, changed "This and following"
  await page.reload()
  const block = page.getByRole('button', { name: /^CS101: Weekly loops\. .*Repeats every week/ })
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(block).toHaveAccessibleName(/09:00–10:00/)
  await page.getByRole('button', { name: 'Next week' }).click()
  await block.click()
  await page.getByRole('dialog', { name: 'Weekly loops' }).getByRole('button', { name: 'Edit' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit study session' })
  await edit.getByRole('textbox', { name: 'Start time' }).fill('11:00')
  await edit.getByRole('button', { name: /^Save (changes|anyway)$/ }).click()
  const scope = page.getByRole('dialog', { name: 'Edit a repeating session' })
  await scope.getByRole('radio', { name: /^This and following sessions/ }).check()
  await scope.getByRole('button', { name: 'Save' }).click()
  await expect(scope).toBeHidden()
  await expect(block).toHaveAccessibleName(/11:00–12:00/)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Change undone.')).toBeVisible()
  await expect(block).toHaveAccessibleName(/09:00–10:00/)
  await page.reload()
  await page.getByRole('button', { name: 'Next week' }).click()
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(block).toHaveAccessibleName(/09:00–10:00/)
})

test('materials: a link, a note, the estimate edit and the uploaded file survive a reload (Storage, D-071)', async ({ page }) => {
  test.slow()
  const account = await createAccount('Dana')
  await addCourse(await accountClient(account), 'CS101', 'Intro to Programming')
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')
  await page.goto('/materials')
  const main = page.getByRole('main')
  const course = { label: 'CS101 · Intro to Programming' }
  const row = (title: string) => main.getByRole('listitem').filter({ hasText: title })
  const form = page.getByRole('dialog', { name: 'Upload material' })
  const add = async () => {
    await main.getByRole('button', { name: 'Upload material' }).first().click()
    await expect(form).toBeVisible()
  }

  await searchFor(page, 'Loops explained')
  await expect(page.getByText('No results for “Loops explained”')).toBeVisible()
  await closeSearch(page)

  await add()
  await form.getByRole('button', { name: 'Add link' }).first().click()
  await form.getByRole('combobox', { name: 'Course' }).selectOption(course)
  await form.getByRole('textbox', { name: 'Web address' }).fill('example.edu/loops')
  await form.getByRole('textbox', { name: 'Title' }).fill('Loops explained')
  await form.getByRole('button', { name: 'Add link' }).last().click()
  await expect(form).toBeHidden()
  await expect((await searchFor(page, 'Loops explained')).getByRole('option', { name: /Loops explained/ })).toBeVisible()
  await closeSearch(page)

  await add()
  await form.getByRole('combobox', { name: 'Course' }).selectOption(course)
  await form.locator('input[type=file]').setInputFiles(LECTURE_PDF)
  await form.getByRole('textbox', { name: 'Title' }).fill('Week 12: Induction')
  await form.getByRole('button', { name: 'Upload', exact: true }).click()
  await expect(form).toBeHidden()
  await expect(row('Week 12: Induction').getByRole('status')).toHaveCount(0) // estimated

  // The file opens; the student corrects the estimate
  const details = page.getByRole('dialog', { name: 'Week 12: Induction' })
  await row('Week 12: Induction').getByRole('button', { name: /^Week 12: Induction/ }).click()
  await expect(details.getByRole('link', { name: /^Open/ })).toBeVisible()
  const estimate = details.getByRole('region', { name: /Study estimate/ })
  await expect(estimate).toContainText('12 pages')
  await estimate.getByRole('button', { name: 'Edit estimate' }).click()
  await estimate.getByRole('spinbutton', { name: 'Study time (hours)' }).fill('3.5')
  await estimate.getByRole('button', { name: 'Save estimate' }).click()
  await expect(estimate).toContainText('Edited by you')

  await page.reload()
  await expect(row('Loops explained')).toBeVisible()
  await expect(row('Week 12: Induction')).toContainText('~3.5 h')
  await row('Week 12: Induction').getByRole('button', { name: /^Week 12: Induction/ }).click()
  await expect(estimate).toContainText('Edited by you')
  await expect(estimate).toContainText('12 pages')
  // The file is stored (D-071): Open and Download are signed links to it, no "this tab" note
  const open = details.getByRole('link', { name: /^Open/ })
  await expect(open).toHaveAttribute('href', /\/storage\/v1\/object\/sign\/materials\//)
  await expect(details.getByRole('link', { name: /^Download/ })).toHaveAttribute('href', /\/storage\/v1\/object\/sign\/materials\/.*download=/)
  await expect(details).not.toContainText('Kept in this browser tab')
  const response = await page.request.get((await open.getAttribute('href'))!)
  expect(response.status()).toBe(200)
  expect((await response.body()).subarray(0, 4).toString()).toBe('%PDF')
})
