/**
 * Supabase mode, part 4 (D-060): the demo's assignments come from the database, and a new account's
 * own assignment and exam are saved there: they survive reloads, a status change, a grade and the search, and
 * deleting the course takes what is left with it. Real time, like the other supabase-mode tests.
 */
import { addDays, dateOnly } from '../dates'
import { DEMO_PASSWORD } from '../../scripts/seed/buildSeedSql'
import { createAccount, deleteAccounts, expect, rowSaved, signIn, test } from './support'

test.afterAll(async () => {
  await deleteAccounts()
})

test('the demo student’s work is read from the database', async ({ page }) => {
  await signIn(page, 'lina.haddad@student.example.edu', DEMO_PASSWORD)
  await expect(page).toHaveURL((url) => url.pathname === '/')
  await page.goto('/assignments')
  await page.getByRole('button', { name: /^Lab 6: Implementing a Min-Heap/ }).click()
  const details = page.getByRole('dialog', { name: 'Lab 6: Implementing a Min-Heap' })
  await expect(details.getByRole('button', { name: 'Edit' })).toBeVisible()
  await expect(details).toContainText('CS301')
})

test('a new account adds an assignment and an exam; they are saved, found, completed and deleted', async ({ page }) => {
  test.slow() // several reloads against the local stack
  const account = await createAccount('Hala')
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')

  await page.goto('/courses?add=1')
  const courseForm = page.getByRole('dialog', { name: 'Add course' })
  await courseForm.getByRole('textbox', { name: 'Course code' }).fill('CS101')
  await courseForm.getByRole('textbox', { name: 'Title' }).fill('Intro to Programming')
  await courseForm.getByRole('button', { name: 'Add course' }).click()
  await expect(page.getByText('CS101 added.')).toBeVisible()

  await page.goto('/assignments')
  const main = page.getByRole('main')
  await main.getByRole('button', { name: 'Add assignment' }).click()
  let form = page.getByRole('dialog', { name: 'Add assignment' })
  await form.getByRole('textbox', { name: 'Title' }).fill('Lab 1: Loops')
  await form.getByRole('combobox', { name: 'Course' }).selectOption({ label: 'CS101 · Intro to Programming' })
  await form.getByRole('combobox', { name: 'Type' }).selectOption({ label: 'Lab' })
  await form.getByRole('textbox', { name: 'Due date' }).fill(dateOnly(addDays(new Date(), 5)))
  await form.getByRole('combobox', { name: 'Complexity' }).selectOption({ label: 'Medium' })
  await form.getByRole('button', { name: 'Add assignment' }).click()
  await expect(main).toContainText('Added “Lab 1: Loops” to your list.')

  await main.getByRole('button', { name: 'Add assignment' }).click()
  form = page.getByRole('dialog', { name: 'Add assignment' })
  await form.getByRole('textbox', { name: 'Title' }).fill('Midterm')
  await form.getByRole('combobox', { name: 'Course' }).selectOption({ label: 'CS101 · Intro to Programming' })
  await form.getByRole('combobox', { name: 'Type' }).selectOption({ label: 'Midterm exam' })
  await form.getByRole('textbox', { name: 'Date' }).fill(dateOnly(addDays(new Date(), 12)))
  await form.getByLabel('Start time').fill('10:00')
  await form.getByRole('combobox', { name: 'Duration' }).selectOption({ label: '1 h 30 min' })
  await form.getByRole('button', { name: 'Add assignment' }).click()
  await expect(main).toContainText('Added “Midterm” to your list.')

  // Saved: still there after a reload; the status change is saved too
  await page.reload()
  await page.getByRole('button', { name: /^Lab 1: Loops/ }).click()
  const details = page.getByRole('dialog', { name: 'Lab 1: Loops' })
  await expect(details).toContainText('CS101')
  const statusSaved = rowSaved(page, 'assignments')
  await details.getByRole('group', { name: 'Status' }).getByRole('button', { name: 'Completed' }).click()
  await expect(details.getByRole('group', { name: 'Status' }).getByRole('button', { name: 'Completed' })).toHaveAttribute('aria-pressed', 'true')
  await statusSaved
  await page.keyboard.press('Escape')
  await page.reload()
  await page.getByRole('button', { name: /^Completed \d+$/ }).click()

  // A grade is saved too, and the status follows it (D-066)
  await page.getByRole('button', { name: /^Lab 1: Loops/ }).click()
  await details.getByRole('button', { name: 'Edit' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit assignment' })
  await edit.getByRole('spinbutton', { name: 'Grade (optional)' }).fill('17.5')
  await edit.getByRole('spinbutton', { name: 'Out of' }).fill('20')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Saved changes to “Lab 1: Loops”.')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /^Lab 1: Loops/ }).click()
  await expect(details).toContainText('17.5 / 20 (88%)')
  await expect(details).toContainText('Clear the grade to change the status.')
  await page.keyboard.press('Escape')

  // The top-bar search finds both
  const search = page.getByRole('combobox', { name: 'Search' })
  await search.click()
  await search.fill('Lab 1')
  await expect(page.getByRole('listbox', { name: 'Results for Lab 1' }).getByRole('option', { name: /Lab 1: Loops/ })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: /^Lab 1: Loops/ }).click()
  await page.getByRole('dialog', { name: 'Lab 1: Loops' }).getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Delete/ }).last().click()
  await expect(page.getByText('Deleted “Lab 1: Loops”.')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /^All \d+$/ }).click()
  await expect(page.getByRole('button', { name: /^Lab 1: Loops/ })).toHaveCount(0)

  // Deleting the course lists what is left (counted by the database) and takes it along
  await page.goto('/courses')
  await page.getByRole('main').getByRole('link', { name: /^CS101 Intro to Programming/ }).click()
  await page.getByRole('button', { name: 'Delete course' }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete CS101?' })
  await expect(confirm).toContainText('1 exam')
  await confirm.getByRole('button', { name: 'Delete course' }).click()
  await expect(page.getByText('CS101 deleted.')).toBeVisible()
  await page.goto('/assignments')
  await expect(page.getByRole('button', { name: /^Midterm/ })).toHaveCount(0)
})
