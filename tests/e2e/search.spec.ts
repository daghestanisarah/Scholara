/** Top-bar search (D-029): shortcut, Jump to, groups, keyboard choice, Escape. */
import { openPage } from './support/app'
import { expect, test } from './support/fixtures'

test('"/" focuses the search; empty shows Jump to; Escape closes @smoke', async ({ page }) => {
  await openPage(page, '/')
  await page.keyboard.press('/')
  const search = page.getByRole('combobox', { name: 'Search' })
  await expect(search).toBeFocused()
  await expect(page.getByRole('listbox', { name: 'Jump to' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toBeHidden()
})

test('results are grouped and chosen with the keyboard', async ({ page }) => {
  await openPage(page, '/')
  const search = page.getByRole('combobox', { name: 'Search' })
  await search.click()
  await search.fill('cs315')
  const results = page.getByRole('listbox', { name: 'Results for cs315' })
  await expect(results.getByRole('group', { name: /^Courses \(1\)$/ })).toBeVisible()
  const options = results.getByRole('option')
  await expect(options.first()).toContainText('Database Systems')
  // The best match is highlighted right away; arrows move the highlight
  const idOf = async (index: number) => (await options.nth(index).getAttribute('id'))!
  await expect(search).toHaveAttribute('aria-activedescendant', await idOf(0))
  await page.keyboard.press('ArrowDown')
  await expect(search).toHaveAttribute('aria-activedescendant', await idOf(1))
  await page.keyboard.press('ArrowUp')
  await expect(search).toHaveAttribute('aria-activedescendant', await idOf(0))
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/courses\/course-cs315$/)
})

test('accents and case are ignored; no results says so', async ({ page }) => {
  await openPage(page, '/')
  const search = page.getByRole('combobox', { name: 'Search' })
  await search.click()
  await search.fill('HÉAPS')
  // Also a study session now (D-051), so look in one group
  await expect(page.getByRole('group', { name: /^Materials / }).getByRole('option', { name: /Heaps and Priority Queues/ })).toBeVisible()
  await search.fill('zzzz-nothing')
  await expect(page.getByRole('banner')).toContainText(/No results/i)
})

test('a 1-character query matches course codes only', async ({ page }) => {
  await openPage(page, '/')
  const search = page.getByRole('combobox', { name: 'Search' })
  await search.click()
  await search.fill('m')
  await expect(page.getByRole('option')).toHaveCount(1)
  await expect(page.getByRole('option').first()).toContainText('Linear Algebra')
})
