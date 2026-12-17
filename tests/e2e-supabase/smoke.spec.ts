/**
 * Supabase mode, part 6 (D-062): every page with the demo student's data from the database (the seed),
 * and the proof that a supabase build has no mock data to fall back to.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { DEMO_PASSWORD } from '../../scripts/seed/buildSeedSql'
import { appPages, expect, openAppPage, signIn, signOut, test } from './support'

const DEMO_EMAIL = 'lina.haddad@student.example.edu'

test('the supabase build contains no mock data (no service can fall back to it)', () => {
  const assets = new URL('../../dist-supabase/assets/', import.meta.url)
  const code = readdirSync(assets).filter((name) => name.endsWith('.js')).map((name) => readFileSync(new URL(name, assets), 'utf8'))
  expect(code.length).toBeGreaterThan(0)
  // One value of each kind of mock record
  for (const marker of ['course-cs301', 'asg-cs', 'exam-cs', 'mat-cs', 'notif-0', 'conv-1', 'mdl-48211', 'student-001', 'lina.haddad', 'moodle.example.edu']) {
    expect(code.filter((text) => text.includes(marker)), marker).toHaveLength(0)
  }
  // …and the check itself finds what is there
  expect(code.some((text) => text.includes('apply_session_batch'))).toBe(true)
})

test('every page shows the demo student’s data from the database', async ({ page }) => {
  test.slow()
  await signIn(page, DEMO_EMAIL, DEMO_PASSWORD)
  await expect(page).toHaveURL((url) => url.pathname === '/')
  const main = page.getByRole('main')
  await main.getByRole('link', { name: /CS301/ }).first().waitFor()
  await page.goto('/courses')
  await main.getByRole('link', { name: /Algorithms/ }).first().click()
  await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}$/) // a database id
  const courseId = new URL(page.url()).pathname.split('/').pop()

  const shows: Record<string, string | RegExp> = {
    '/': 'CS301', '/courses': '5 enrolled courses', '/planner': 'CS301', '/assignments': 'Problem Set 5: Dynamic Programming',
    '/assistant': 'Heaps: sift-up vs sift-down', '/materials': 'across 5 courses', [`/courses/${courseId}`]: 'CS301',
  }
  for (const { path, heading } of appPages(courseId)) {
    await openAppPage(page, path, heading)
    if (shows[path]) await expect(main, path).toContainText(shows[path])
  }

  // The bell lists the saved notifications
  await page.getByRole('button', { name: /^Notifications, \d+ unread$/ }).click()
  await expect(page.getByRole('region', { name: 'Notifications', exact: true })).toContainText('SQL Lab: Joins and Subqueries')
  await page.keyboard.press('Escape')

  // The assistant's demo reply quotes the material's saved summary from the database
  await page.goto('/assistant')
  await main.getByText('Heaps: sift-up vs sift-down').first().click()
  await expect(main).toContainText('A min-heap keeps every parent less than or equal to its children.')
  await signOut(page)
})
