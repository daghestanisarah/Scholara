/** Study Materials (D-023, D-066): course filter, search, details, add a link, To Schedule. */
import { openPage } from './support/app'
import { expect, test, type Page } from './support/fixtures'

const items = (page: Page) => page.getByRole('main').getByRole('list').first().getByRole('listitem')

test('course filter and search @smoke', async ({ page }) => {
  await openPage(page, '/materials')
  await expect(items(page)).toHaveCount(12)
  await page.getByRole('button', { name: 'CS301 Data Structures and Algorithms: 3 materials' }).click()
  await expect(page).toHaveURL(/\?course=course-cs301$/)
  await expect(items(page)).toHaveCount(3)
  await page.getByRole('searchbox', { name: /^Search materials/ }).fill('heaps')
  await expect(items(page)).toHaveCount(1)
  await page.getByRole('combobox', { name: 'Filter by material type' }).selectOption({ label: 'PDFs' })
  await expect(page.getByRole('main')).toContainText(/No materials|Nothing matches|No results/i)
})

test('details of a material: every one can be renamed and deleted', async ({ page }) => {
  await openPage(page, '/materials')
  await page.getByRole('button', { name: /^Week 11: Dynamic Programming I/ }).click()
  const details = page.getByRole('dialog', { name: 'Week 11: Dynamic Programming I' })
  await expect(details).toContainText('CS301-W11-dynamic-programming.pptx')
  await expect(details).toContainText('File not stored yet. Upload again to open it.')
  await expect(details.getByRole('button', { name: 'Rename' })).toBeVisible()
  await expect(details.getByRole('button', { name: 'Delete' })).toBeVisible()
  await expect(details.getByRole('link', { name: 'Open Study Planner' })).toHaveAttribute('href', '/planner')
})

test('add a link, then put it on To Schedule', async ({ page }) => {
  await openPage(page, '/materials')
  await page.getByRole('main').getByRole('button', { name: 'Upload material' }).click()
  const form = page.getByRole('dialog', { name: 'Upload material' })
  await form.getByRole('button', { name: 'Add link' }).first().click()
  await form.getByRole('combobox', { name: 'Course' }).selectOption({ label: 'CS315 · Database Systems' })
  await form.getByRole('textbox', { name: 'Web address' }).fill('notes')
  await form.getByRole('textbox', { name: 'Title' }).fill('SQL joins explained')
  await form.getByRole('button', { name: 'Add link' }).last().click()
  await expect(form.getByRole('textbox', { name: 'Web address' })).toHaveAttribute('aria-invalid', 'true')
  await form.getByRole('textbox', { name: 'Web address' }).fill('example.edu/sql-joins')
  await form.getByRole('button', { name: 'Add link' }).last().click()
  await expect(form).toBeHidden()
  await expect(page.getByRole('main')).toContainText('Added “SQL joins explained” to CS315.')
  await expect(items(page).filter({ hasText: 'SQL joins explained' })).toHaveCount(1)

  await page.getByRole('button', { name: 'Add SQL joins explained to Study Planner' }).click()
  const plan = page.getByRole('dialog', { name: 'Add to Study Planner' })
  await plan.getByRole('combobox', { name: 'Study time' }).selectOption({ label: '45 min' })
  await plan.getByRole('button', { name: 'Add to Study Planner' }).click()
  await expect(page.getByRole('main')).toContainText('Added “SQL joins explained” to To Schedule in your Study Planner.')
})
