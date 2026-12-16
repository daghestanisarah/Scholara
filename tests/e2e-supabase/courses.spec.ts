/**
 * Supabase mode (D-059): a new account adds its first course from the Overview's checklist, and the
 * course (with its class times) is saved to the database: it survives reloads, edits and a delete.
 */
import { createAccount, deleteAccounts, expect, signIn, test } from './support'

test.afterAll(async () => {
  await deleteAccounts()
})

test('add, edit and delete a course; every change survives a reload', async ({ page }) => {
  test.slow() // several reloads against the local stack
  const account = await createAccount('Rami')
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')

  // The checklist starts with the courses step, which opens Add course on My Courses
  const step = page.getByRole('listitem').filter({ hasText: 'Add your courses' })
  await expect(step).toContainText('(not done)')
  await step.getByRole('link', { name: 'Add course' }).click()
  await expect(page).toHaveURL(/\/courses\?add=1$/)
  const dialog = page.getByRole('dialog', { name: 'Add course' })
  await dialog.getByRole('textbox', { name: 'Course code' }).fill('CS101')
  await dialog.getByRole('textbox', { name: 'Title' }).fill('Intro to Programming')
  await dialog.getByRole('button', { name: 'Add class time' }).click()
  await dialog.getByRole('combobox', { name: 'Class 1: day' }).selectOption('sunday')
  await dialog.getByRole('textbox', { name: 'Room (optional)' }).fill('B12')
  await dialog.getByRole('button', { name: 'Add course' }).click()
  await expect(page.getByText('CS101 added.')).toBeVisible()
  await expect(page).toHaveURL(/\/courses$/)

  await page.reload()
  const card = page.getByRole('main').getByRole('link', { name: /^CS101 Intro to Programming/ })
  await expect(card).toBeVisible()
  await expect(page.getByText('1 course this semester')).toBeVisible()

  await card.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Intro to Programming')
  await page.getByRole('button', { name: 'Edit course' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit CS101' })
  await expect(edit.getByRole('combobox', { name: 'Class 1: day' })).toHaveValue('sunday')
  await expect(edit.getByRole('textbox', { name: 'Room (optional)' })).toHaveValue('B12')
  await edit.getByRole('textbox', { name: 'Title' }).fill('Programming I')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Course saved.')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Programming I')

  // The checklist step is done now
  await page.goto('/')
  await expect(page.getByRole('listitem').filter({ hasText: 'Add your courses' })).toContainText('(done)')

  await page.goBack()
  await page.getByRole('button', { name: 'Delete course' }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete CS101?' })
  await expect(confirm).toContainText('Nothing else belongs to this course yet.')
  await confirm.getByRole('button', { name: 'Delete course' }).click()
  await expect(page).toHaveURL(/\/courses$/)
  await expect(page.getByText('CS101 deleted.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('No courses yet')).toBeVisible()
})
