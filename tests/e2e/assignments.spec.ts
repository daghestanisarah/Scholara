/** Assignments (D-021, D-066): summary, tabs, filters, details, status, adding, editing, grades, deleting. */
import { NOW } from '../now'
import { addDays, dateOnly } from '../dates'
import { openPage, toast } from './support/app'
import { expect, test } from './support/fixtures'

const list = (page: import('@playwright/test').Page) => page.getByRole('main').getByRole('list').first().getByRole('listitem')

test('tabs, search and course filter @smoke', async ({ page }) => {
  await openPage(page, '/assignments')
  await expect(page.getByRole('button', { name: 'All 22' })).toHaveAttribute('aria-pressed', 'true')
  await expect(list(page)).toHaveCount(22)
  await page.getByRole('button', { name: /^Overdue \d+$/ }).click()
  await expect(list(page)).toHaveCount(1)
  await expect(list(page).first()).toContainText('SQL Lab: Joins and Subqueries')
  await page.getByRole('button', { name: /^All \d+$/ }).click()

  await page.getByRole('searchbox', { name: 'Search assignments by title' }).fill('midterm')
  await expect(list(page)).toHaveCount(2)
  await page.getByRole('combobox', { name: 'Filter by course' }).selectOption({ label: 'CS315 · Database Systems' })
  await expect(list(page)).toHaveCount(1)
})

test('details: change the status', async ({ page }) => {
  await openPage(page, '/assignments')
  await page.getByRole('button', { name: /^Lab 6: Implementing a Min-Heap/ }).click()
  const details = page.getByRole('dialog', { name: 'Lab 6: Implementing a Min-Heap' })
  const status = details.getByRole('group', { name: 'Status' })
  await status.getByRole('button', { name: 'Completed' }).click()
  await expect(status.getByRole('button', { name: 'Completed' })).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^Completed \d+$/ }).click()
  await expect(list(page).filter({ hasText: 'Lab 6: Implementing a Min-Heap' })).toHaveCount(1)
})

test('add your own assignment, with validation', async ({ page }) => {
  await openPage(page, '/assignments')
  await page.getByRole('main').getByRole('button', { name: 'Add assignment' }).click()
  const form = page.getByRole('dialog', { name: 'Add assignment' })
  await form.getByRole('button', { name: 'Add assignment' }).click()
  await expect(form.getByRole('textbox', { name: 'Title' })).toHaveAttribute('aria-invalid', 'true')
  await expect(form.getByRole('textbox', { name: 'Title' })).toBeFocused()

  await form.getByRole('textbox', { name: 'Title' }).fill('Lab 7: Hash tables')
  await form.getByRole('combobox', { name: 'Course' }).selectOption({ label: 'CS301 · Data Structures and Algorithms' })
  await form.getByRole('combobox', { name: 'Type' }).selectOption({ index: 1 })
  await form.getByRole('textbox', { name: 'Due date' }).fill(dateOnly(addDays(NOW, 5)))
  await form.getByRole('combobox', { name: 'Complexity' }).selectOption({ label: 'Medium' })
  await form.getByRole('spinbutton', { name: 'Estimated hours (optional)' }).fill('3')
  await form.getByRole('button', { name: 'Add assignment' }).click()

  await expect(form).toBeHidden()
  await expect(page.getByRole('main')).toContainText('Added “Lab 7: Hash tables” to your list.')
  const row = list(page).filter({ hasText: 'Lab 7: Hash tables' })
  await expect(row).toContainText('In 5 days')
})

test('delete an assignment', async ({ page }) => {
  await openPage(page, '/assignments')
  await page.getByRole('main').getByRole('button', { name: 'Add assignment' }).click()
  const form = page.getByRole('dialog', { name: 'Add assignment' })
  await form.getByRole('textbox', { name: 'Title' }).fill('Temporary task')
  await form.getByRole('combobox', { name: 'Course' }).selectOption({ index: 1 })
  await form.getByRole('combobox', { name: 'Type' }).selectOption({ index: 1 })
  await form.getByRole('textbox', { name: 'Due date' }).fill(dateOnly(addDays(NOW, 3)))
  await form.getByRole('combobox', { name: 'Complexity' }).selectOption({ label: 'Low' })
  await form.getByRole('button', { name: 'Add assignment' }).click()
  await expect(form).toBeHidden()

  await page.getByRole('button', { name: /^Temporary task/ }).click()
  await page.getByRole('dialog', { name: 'Temporary task' }).getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Delete/ }).last().click()
  await expect(toast(page, 'Deleted “Temporary task”.')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Temporary task/ })).toHaveCount(0)
})

test('enter a grade, change it and clear it', async ({ page }) => {
  await openPage(page, '/assignments')
  const open = () => page.getByRole('button', { name: /^Lab 6: Implementing a Min-Heap/ }).click()
  const details = page.getByRole('dialog', { name: 'Lab 6: Implementing a Min-Heap' })
  const form = page.getByRole('dialog', { name: 'Edit assignment' })
  const grade = form.getByRole('spinbutton', { name: 'Grade (optional)' })
  const outOf = form.getByRole('spinbutton', { name: 'Out of' })
  const save = form.getByRole('button', { name: 'Save changes' })

  await open()
  await details.getByRole('button', { name: 'Edit' }).click()
  await expect(grade).toHaveValue('')
  await expect(outOf).toHaveValue('')

  // Both fields or neither, and at most "out of"
  await grade.fill('17.5')
  await save.click()
  await expect(form.getByText('Enter what the grade is out of.')).toBeVisible()
  await expect(outOf).toBeFocused()
  await outOf.fill('0')
  await expect(form.getByText('Enter a number above 0.')).toBeVisible()
  await outOf.fill('15')
  await expect(form.getByText('The grade can’t be more than “Out of”.')).toBeVisible()
  await outOf.fill('20')
  await save.click()

  // Back in the details: graded, so the status follows the grade
  await expect(details).toContainText('17.5 / 20 (88%)')
  await expect(details).toContainText('Clear the grade to change the status.')
  await expect(details.getByRole('group', { name: 'Status' })).toHaveCount(0)

  await details.getByRole('button', { name: 'Edit' }).click()
  await expect(grade).toHaveValue('17.5')
  await grade.fill('')
  await save.click()
  await expect(form.getByText('Enter the grade, or clear “Out of” too.')).toBeVisible()
  await outOf.fill('')
  await save.click()
  await expect(details.getByRole('group', { name: 'Status' }).getByRole('button', { name: 'Completed' })).toHaveAttribute('aria-pressed', 'true')
  await expect(details).not.toContainText('17.5')
})

test('graded work can be edited and deleted', async ({ page }) => {
  await openPage(page, '/assignments')
  await page.getByRole('button', { name: /^Problem Set 4: Graph Traversal/ }).click()
  await page.getByRole('dialog', { name: 'Problem Set 4: Graph Traversal' }).getByRole('button', { name: 'Edit' }).click()
  const form = page.getByRole('dialog', { name: 'Edit assignment' })
  await form.getByRole('textbox', { name: 'Title' }).fill('Problem Set 4')
  await form.getByRole('button', { name: 'Save changes' }).click()
  const details = page.getByRole('dialog', { name: 'Problem Set 4' })
  await expect(details).toContainText('88 / 100 (88%)')
  await details.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Delete/ }).last().click()
  await expect(toast(page, 'Deleted “Problem Set 4”.')).toBeVisible()
})

test('an exam asks for its grade only once it is over', async ({ page }) => {
  await openPage(page, '/assignments')
  const form = page.getByRole('dialog', { name: 'Edit exam' })
  await page.getByRole('searchbox', { name: 'Search assignments by title' }).fill('midterm')
  await list(page).first().getByRole('button').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(form.getByRole('textbox', { name: 'Title' })).toHaveValue('Midterm Exam')
  await expect(form.getByRole('spinbutton', { name: 'Grade (optional)' })).toHaveCount(0)
  await form.getByRole('button', { name: 'Cancel' }).click()
  await page.keyboard.press('Escape')

  await page.getByRole('searchbox', { name: 'Search assignments by title' }).fill('quiz 2')
  await list(page).first().getByRole('button').click()
  const details = page.getByRole('dialog', { name: 'Quiz 2: Transport Layer' })
  await expect(details).toContainText('17 / 20 (85%)')
  await details.getByRole('button', { name: 'Edit' }).click()
  await form.getByRole('spinbutton', { name: 'Grade (optional)' }).fill('18')
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(details).toContainText('18 / 20 (90%)')
})
