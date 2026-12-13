/** Assignments (D-021, D-030): summary, tabs, filters, details, status, add your own. */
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

test('details: change the status of a Moodle item', async ({ page }) => {
  await openPage(page, '/assignments')
  await page.getByRole('button', { name: /^Lab 6: Implementing a Min-Heap/ }).click()
  const details = page.getByRole('dialog', { name: 'Lab 6: Implementing a Min-Heap' })
  await expect(details).toContainText('From Moodle. Only the status can be changed here.')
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
  await expect(row).toContainText('Added by you')
  await expect(row).toContainText('In 5 days')
})

test('delete your own assignment', async ({ page }) => {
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
