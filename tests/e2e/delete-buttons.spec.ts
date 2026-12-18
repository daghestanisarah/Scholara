/**
 * Every button that starts a delete shows the danger style (D-032 colour budget: red for destructive
 * actions): `danger` text, in light and dark mode, with at least 4.5:1 contrast (WCAG AA) against
 * what is behind it.
 */
import type { Locator } from '@playwright/test'
import { THEMES, navigateInApp, openPage } from './support/app'
import { importSampleCalendar } from './support/calendar'
import { expect, test } from './support/fixtures'

/** The button's text colour, the `danger` token's colour and the contrast against its background. */
async function dangerLook(button: Locator) {
  return button.evaluate((element) => {
    const probe = document.createElement('span')
    probe.className = 'text-danger'
    document.body.append(probe)
    const danger = getComputedStyle(probe).color
    probe.remove()

    const rgb = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number)
    const luminance = ([r, g, b]: number[]) => {
      const [lr, lg, lb] = [r!, g!, b!].map((channel) => {
        const c = channel / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * lr! + 0.7152 * lg! + 0.0722 * lb!
    }
    let background = 'rgba(0, 0, 0, 0)'
    for (let node: Element | null = element; node; node = node.parentElement) {
      const value = getComputedStyle(node).backgroundColor
      if (rgb(value)[3] !== 0) {
        background = value
        break
      }
    }
    const color = getComputedStyle(element).color
    const [light, dark] = [luminance(rgb(color)), luminance(rgb(background))].sort((a, b) => b - a)
    return { color, danger, contrast: (light! + 0.05) / (dark! + 0.05) }
  })
}

async function expectDangerStyle(button: Locator) {
  await expect(button).toBeVisible()
  const look = await dangerLook(button)
  expect(look.color).toBe(look.danger)
  expect(look.contrast).toBeGreaterThanOrEqual(4.5)
}

for (const theme of THEMES) {
  test.describe(`${theme} theme`, () => {
    test.use({ theme })
    // Each test opens two or three pages (one imports a calendar)
    test.describe.configure({ timeout: 60_000 })

    test('the Delete buttons in the details windows and on a course page', async ({ page }) => {
      await openPage(page, '/assignments')
      await page.getByRole('button', { name: /^Lab 6: Implementing a Min-Heap/ }).click()
      await expectDangerStyle(page.getByRole('dialog', { name: 'Lab 6: Implementing a Min-Heap' }).getByRole('button', { name: 'Delete' }))

      await openPage(page, '/courses/course-cs301')
      await expectDangerStyle(page.getByRole('button', { name: 'Delete course' }))
    })

    test('the Remove button in Settings → Semester calendar', async ({ page }) => {
      await importSampleCalendar(page)
      await navigateInApp(page, '/settings')
      await expectDangerStyle(page.getByRole('region', { name: 'Semester calendar' }).getByRole('button', { name: /^Remove/ }))
    })
  })
}
