import { readdirSync, readFileSync } from 'node:fs'
import { NOW } from '../now'
import { expect, test } from './support/fixtures'

test('harness: the clock is frozen and the app loads signed in @smoke', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Good morning')
  await expect(page.getByText(NOW.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))).toBeVisible()
})

test('a mock build contains no Supabase code (D-053) @smoke', () => {
  const assets = new URL('../../dist/assets/', import.meta.url)
  const code = readdirSync(assets).filter((name) => name.endsWith('.js')).map((name) => readFileSync(new URL(name, assets), 'utf8'))
  expect(code.length).toBeGreaterThan(0)
  // The database functions, tables and the client's storage key appear only in the Supabase services
  for (const marker of ['apply_session_batch', 'save_course', 'study_sessions', 'study_tasks', 'error_reports', 'scholara-auth']) {
    expect(code.filter((text) => text.includes(marker)), marker).toHaveLength(0)
  }
})
