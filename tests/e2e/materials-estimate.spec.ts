/** Study estimates for materials (D-041, D-042): upload → estimate, edit/reset/re-estimate, course workload, planner. */
import { fileURLToPath } from 'node:url'
import { SIZES, THEMES, hasHorizontalOverflow, navigateInApp, openPage } from './support/app'
import { expect, test, type Page } from './support/fixtures'

const LECTURE_PDF = fileURLToPath(new URL('./files/lecture-12.pdf', import.meta.url))
const rows = (page: Page) => page.getByRole('main').getByRole('list').first().getByRole('listitem')
const row = (page: Page, title: string) => rows(page).filter({ hasText: title })

async function uploadLecture(page: Page, title: string) {
  await page.getByRole('main').getByRole('button', { name: 'Upload material' }).click()
  const form = page.getByRole('dialog', { name: 'Upload material' })
  await form.getByRole('combobox', { name: 'Course' }).selectOption({ label: 'CS301 · Data Structures and Algorithms' })
  await form.locator('input[type=file]').setInputFiles(LECTURE_PDF)
  await form.getByRole('textbox', { name: 'Title' }).fill(title)
  await form.getByRole('button', { name: 'Upload', exact: true }).click()
  await expect(form).toBeHidden()
}

test('an uploaded PDF is estimated from its real page count @smoke', async ({ page }) => {
  await openPage(page, '/materials')
  await uploadLecture(page, 'Week 12: Proofs by induction')
  const uploaded = row(page, 'Week 12: Proofs by induction')
  await expect(uploaded.getByRole('status')).toHaveText('Estimating study time…')
  // Reading (the default for a PDF), level 300, a hard topic: 12 pages × 8 min × 1.24 = 119 → 2 h
  await expect(uploaded).toContainText('High complexity')
  await expect(uploaded).toContainText('~2 h')
  await expect(uploaded.getByText('Study time about 2 hours')).toBeAttached()
  await expect(uploaded.getByRole('status')).toHaveCount(0)

  await uploaded.getByRole('button', { name: /^Week 12: Proofs by induction/ }).click()
  const estimate = page.getByRole('dialog', { name: 'Week 12: Proofs by induction' }).getByRole('region', { name: /Study estimate/ })
  await expect(estimate).toContainText('Estimated by AI (demo)')
  await expect(estimate).toContainText('12 pages')
  await expect(estimate.getByRole('listitem')).toHaveText([
    '12 pages',
    'Covers proofs, which most students find hard',
    'Level 300 course',
    'About 8 min per page to understand',
  ])
  await expect(estimate).toContainText('Confidence: Medium')
})

test('edit the estimate, reset it, and re-estimate', async ({ page }) => {
  await openPage(page, '/materials')
  await page.getByRole('button', { name: /^Week 10: Heaps and Priority Queues/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Week 10: Heaps and Priority Queues' })
  const estimate = dialog.getByRole('region', { name: /Study estimate/ })
  await expect(estimate).toContainText('42 slides · 4 sections')
  await expect(estimate).toContainText('Medium complexity')

  await estimate.getByRole('button', { name: 'Edit estimate' }).click()
  const complexity = estimate.getByRole('combobox', { name: 'Complexity' })
  await expect(complexity).toBeFocused()
  const hours = estimate.getByRole('spinbutton', { name: 'Study time (hours)' })
  await expect(hours).toHaveValue('2')
  await hours.fill('50')
  await estimate.getByRole('button', { name: 'Save estimate' }).click()
  await expect(hours).toHaveAttribute('aria-invalid', 'true')
  await expect(estimate).toContainText('Enter between 0.25 and 40 hours.')
  await hours.fill('3.5')
  await complexity.selectOption({ label: 'High' })
  await estimate.getByRole('spinbutton', { name: 'Chapters (optional)' }).fill('2')
  await estimate.getByRole('button', { name: 'Save estimate' }).click()
  await expect(estimate.getByRole('button', { name: 'Edit estimate' })).toBeFocused()
  await expect(estimate).toContainText('Edited by you')
  await expect(estimate).toContainText('High complexity')
  await expect(estimate).toContainText('Your edit is used. The estimate was 2 h, medium complexity.')

  // The list follows the edit
  await dialog.getByRole('button', { name: 'Close' }).first().click()
  const heaps = row(page, 'Week 10: Heaps and Priority Queues')
  await expect(heaps).toContainText('~3.5 h')
  await expect(heaps).toContainText('2 chapters')
  await expect(heaps).toContainText('Edited')

  // Re-estimate keeps the student's edit; Reset goes back to the estimate
  await heaps.getByRole('button', { name: /^Week 10: Heaps/ }).click()
  await estimate.getByRole('button', { name: 'Re-estimate' }).click()
  await expect(estimate.getByRole('status')).toHaveText('Estimating study time…')
  await expect(estimate).toContainText('Edited by you')
  await estimate.getByRole('button', { name: 'Reset to estimate' }).click()
  await expect(estimate).toContainText('Estimated by AI (demo)')
  await expect(estimate).toContainText('Medium complexity')
  await dialog.getByRole('button', { name: 'Close' }).first().click()
  await expect(heaps).toContainText('~2 h')
  await expect(heaps).not.toContainText('Edited')
})

test('Course Details: the material workload and each row\'s estimate', async ({ page }) => {
  await openPage(page, '/courses/course-cs301')
  const main = page.getByRole('main')
  // 15 min + 2 h + 2 h 45 min = 5 h; Dynamic Programming is High
  await expect(main).toContainText('About 5 h of material · 1 high-complexity · Newest week first')
  const dp = main.getByRole('listitem').filter({ hasText: 'Dynamic Programming I' })
  await expect(dp).toContainText('High complexity')
  await expect(dp).toContainText('~3 h')
})

test('Add to Study Planner follows the estimate and suggests how to split it', async ({ page }) => {
  await openPage(page, '/materials')
  await page.getByRole('button', { name: 'Add Week 9: Functional Dependencies to Study Planner' }).click()
  const plan = page.getByRole('dialog', { name: 'Add to Study Planner' })
  const time = plan.getByRole('combobox', { name: 'Study time' })
  await expect(time).toHaveValue('estimate')
  await expect(time.getByRole('option', { selected: true })).toHaveText('Same as the study estimate (~1.5 h)')
  await expect(plan).toContainText('About 1.5 h: one session is enough (your longest session is 1.5 h).')
  await time.selectOption({ label: '4 h' })
  await expect(plan).toContainText('About 4 h: plan 3 sessions of 1.5 h')
  await time.selectOption('estimate')
  await plan.getByRole('button', { name: 'Add to Study Planner' }).click()
  await expect(page.getByRole('main')).toContainText('Added “Week 9: Functional Dependencies” to To Schedule in your Study Planner.')

  // The planner: the estimate in To Schedule, and a new session starts at the split length
  await navigateInApp(page, '/planner')
  const panel = page.getByRole('complementary', { name: 'To Schedule' })
  // The innermost list item (the course group is a list item too)
  const dp = panel.getByRole('listitem').filter({ hasText: 'Week 11: Dynamic Programming I' }).last()
  await expect(dp).toContainText('~3 h')
  await expect(dp).toContainText('High complexity')
  await dp.getByRole('button', { name: 'Schedule Week 11: Dynamic Programming I' }).click()
  const form = page.getByRole('dialog', { name: 'Add study session' })
  await expect(form.getByRole('combobox', { name: 'Duration' })).toHaveValue('90')
  await expect(form).toContainText('About 3 h: plan 2 sessions of 1.5 h')
})

for (const theme of THEMES) {
  test.describe(`${theme}`, () => {
    test.use({ theme })
    for (const [name, viewport] of [['1188×593', SIZES.laptop], ['375×812', SIZES.phone]] as const) {
      test(`estimates fit at ${name}`, async ({ page }) => {
        await page.setViewportSize(viewport)
        await openPage(page, '/materials')
        const dp = row(page, 'Week 11: Dynamic Programming I')
        await expect(dp).toContainText('~3 h')
        // "Added …" is only hidden on phones
        if (viewport.width < 640) await expect(dp.getByText(/^Added /)).toBeHidden()
        else await expect(dp.getByText(/^Added /)).toBeVisible()
        expect(await hasHorizontalOverflow(page)).toBe(false)
        await dp.getByRole('button', { name: /^Week 11: Dynamic Programming I/ }).click()
        const estimate = page.getByRole('region', { name: /Study estimate/ })
        await estimate.getByRole('button', { name: 'Edit estimate' }).click()
        await expect(estimate.getByRole('button', { name: 'Save estimate' })).toBeVisible()
        expect(await hasHorizontalOverflow(page)).toBe(false)
      })
    }
  })
}
