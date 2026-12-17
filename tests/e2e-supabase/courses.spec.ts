/**
 * Supabase mode (D-059): a new account adds its first course from the Overview's checklist, and the
 * course (with its class times) is saved to the database: it survives reloads, edits and a delete.
 */
import { accountClient, addCourse, createAccount, deleteAccounts, expect, signIn, test } from './support'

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
  await expect(card).toContainText('0 of 4.5 hrs') // the suggested weekly target (D-064)

  await card.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Intro to Programming')
  await page.getByRole('button', { name: 'Edit course' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit CS101' })
  await expect(edit.getByRole('combobox', { name: 'Class 1: day' })).toHaveValue('sunday')
  await expect(edit.getByRole('textbox', { name: 'Room (optional)' })).toHaveValue('B12')
  await edit.getByRole('textbox', { name: 'Title' }).fill('Programming I')
  await expect(edit.getByRole('spinbutton', { name: 'Weekly study target (hours)' })).toHaveValue('4.5')
  await edit.getByRole('spinbutton', { name: 'Weekly study target (hours)' }).fill('6')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Course saved.')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Programming I')
  await expect(page.getByRole('progressbar', { name: 'CS101 study hours this week' })).toHaveAttribute('aria-valuetext', /^0 of 6 hours/)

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

test('a course without a weekly target (from before D-064) offers to set one', async ({ page }) => {
  test.slow()
  const account = await createAccount('Salma')
  const courseId = await addCourse(await accountClient(account), 'CS101', 'Intro to Programming')
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')

  await page.goto('/courses')
  const card = page.getByRole('main').getByRole('link', { name: /^CS101 Intro to Programming\. No weekly target yet/ })
  await expect(card).toContainText('No weekly target yet')
  await expect(card).not.toContainText('On track')

  await page.goto(`/courses/${courseId}`)
  const main = page.getByRole('main')
  await expect(main).toContainText('Set a target to see your pace.')
  await expect(main).toContainText('No upcoming deadlines')
  await expect(main.getByRole('progressbar')).toHaveCount(0)
  await main.getByRole('button', { name: 'Set a weekly target' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit CS101' })
  const target = edit.getByRole('spinbutton', { name: 'Weekly study target (hours)' })
  await expect(target).toBeFocused()
  await expect(target).toHaveValue('4.5')
  await target.fill('5')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Course saved.')).toBeVisible()
  const bar = main.getByRole('progressbar', { name: 'CS101 study hours this week' })
  await expect(bar).toHaveAttribute('aria-valuetext', /^0 of 5 hours/)
  await page.reload()
  await expect(bar).toHaveAttribute('aria-valuetext', /^0 of 5 hours/)
})
