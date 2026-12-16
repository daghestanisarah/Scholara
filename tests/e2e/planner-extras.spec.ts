/**
 * Study Planner extras (phase 4): repeating sessions (D-048), touch drag (D-049), Move (D-050),
 * deep links and the "Study sessions" search group (D-051).
 * Sessions in the mock data are relative to today, so the frozen week always looks the same.
 */
import type { CDPSession } from '@playwright/test'
import { dateOnly, shortDay, weekday, weekdayDayMonth } from '../dates'
import { currentPath, hasHorizontalOverflow, navigateInApp, openPage, SIZES, THEMES, toast } from './support/app'
import { expect, test, type Page } from './support/fixtures'

const HOUR_PX = 56 // HOUR_HEIGHT_PX in the planner
const block = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name: typeof name === 'string' ? new RegExp(`^${name}\\.`) : name })
const saturday = weekday(5)
const nextMonday = weekday(7)
const SATURDAY_SESSION = 'CS301: Midterm prep: trees and graph traversal' // Saturday 16:00–17:30

/** Adds "Weekly heaps review" every Monday from next week, for 4 weeks, at 07:00. */
async function addWeeklySeries(page: Page) {
  await page.getByRole('main').getByRole('button', { name: 'Add session' }).click()
  const form = page.getByRole('dialog', { name: 'Add study session' })
  await form.getByRole('combobox', { name: 'Course' }).selectOption({ label: 'CS301 · Data Structures and Algorithms' })
  await form.getByRole('textbox', { name: 'Topic' }).fill('Weekly heaps review')
  await form.getByRole('textbox', { name: 'Date' }).fill(dateOnly(nextMonday))
  await form.getByRole('textbox', { name: 'Start time' }).fill('07:00')
  await form.getByRole('combobox', { name: 'Repeat' }).selectOption({ label: 'Every week' })
  await expect(form.getByRole('button', { name: 'Monday', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await form.getByRole('textbox', { name: 'Until' }).fill(dateOnly(weekday(28)))
  await expect(form.getByText(/^Every Monday until .*: 4 sessions, /)).toBeVisible()
  await form.getByRole('button', { name: /^(Add sessions|Create anyway)$/ }).click()
  await expect(form).toBeHidden()
}

test.describe('repeating sessions', () => {
  test('create a series, edit "This and following", delete "All" and undo @smoke', async ({ page }) => {
    await openPage(page, '/planner')
    await addWeeklySeries(page)
    await expect(toast(page, /^Added 4 sessions of “Weekly heaps review” \(Every Monday until /)).toBeVisible()

    // The planner shows the first week; every week has its occurrence, marked as repeating
    const series = /^CS301: Weekly heaps review\. .*Repeats every week/
    await expect(block(page, series)).toHaveAccessibleName(new RegExp(`${shortDay(nextMonday)}, 07:00–08:00`))
    await page.getByRole('button', { name: 'Next week' }).click()
    await expect(block(page, series)).toHaveAccessibleName(new RegExp(`${shortDay(weekday(14))}, 07:00–08:00`))

    // Details say how it repeats
    await block(page, series).click()
    const details = page.getByRole('dialog', { name: 'Weekly heaps review' })
    await expect(details.getByRole('definition').filter({ hasText: /^Every Monday until / })).toBeVisible()

    // "This and following" from the second week: 08:00 from now on
    await details.getByRole('button', { name: 'Edit' }).click()
    const form = page.getByRole('dialog', { name: 'Edit study session' })
    await expect(form.getByRole('option', { name: 'Doesn’t repeat' })).toHaveCount(0)
    await form.getByRole('textbox', { name: 'Start time' }).fill('08:00')
    await form.getByRole('button', { name: /^Save (changes|anyway)$/ }).click()
    const scope = page.getByRole('dialog', { name: 'Edit a repeating session' })
    await expect(scope.getByRole('radio', { name: 'This session' })).toBeChecked()
    await scope.getByRole('radio', { name: /^This and following sessions/ }).check()
    await scope.getByRole('button', { name: 'Save' }).click()
    await expect(scope).toBeHidden()
    await expect(form).toBeHidden()
    await expect(toast(page, `Saved “Weekly heaps review” from ${shortDay(weekday(14))} on.`)).toBeVisible()
    await expect(block(page, series)).toHaveAccessibleName(/08:00–09:00/)
    await page.getByRole('button', { name: 'Next week' }).click()
    await expect(block(page, series)).toHaveAccessibleName(/08:00–09:00/)
    await page.getByRole('button', { name: 'Previous week' }).click()
    await page.getByRole('button', { name: 'Previous week' }).click()
    await expect(block(page, series)).toHaveAccessibleName(/07:00–08:00/) // the first week kept its time

    // Delete "All" from the new series (the later 3), then Undo
    await page.getByRole('button', { name: 'Next week' }).click()
    await block(page, series).click()
    await details.getByRole('button', { name: 'Delete' }).click()
    await expect(details.getByText('Delete this repeating session?')).toBeVisible()
    await details.getByRole('radio', { name: /^All sessions in the series/ }).check()
    await details.getByRole('button', { name: 'Delete sessions' }).click()
    await expect(details).toBeHidden()
    await expect(toast(page, 'Deleted 3 sessions of “Weekly heaps review”.')).toBeVisible()
    await expect(block(page, series)).toHaveCount(0)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(toast(page, 'Change undone.')).toBeVisible()
    await expect(block(page, series)).toHaveAccessibleName(/08:00–09:00/)
  })

  test('a single delete can be undone too', async ({ page }) => {
    await openPage(page, '/planner')
    await block(page, 'MATH250: Homework 7: eigenvalue problems 1–6').click()
    const details = page.getByRole('dialog', { name: 'Homework 7: eigenvalue problems 1–6' })
    await details.getByRole('button', { name: 'Delete' }).click()
    await expect(details.getByText('You can undo this right after.', { exact: false })).toBeVisible()
    await details.getByRole('button', { name: 'Delete session' }).click()
    await expect(toast(page, 'Deleted “Homework 7: eigenvalue problems 1–6”.')).toBeVisible()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(block(page, 'MATH250: Homework 7: eigenvalue problems 1–6')).toBeVisible()
  })
})

// ── Touch (D-049) ─────────────────────────────────────────────────────

interface Point {
  x: number
  y: number
}

/** Real touch input through the DevTools protocol (Playwright's touchscreen only taps). */
async function fingerOn(page: Page) {
  const cdp: CDPSession = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', point?: Point) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
  return {
    /** Down at `from`, optionally hold, then move to `to` in steps and lift. */
    async drag(from: Point, to: Point, { holdMs = 0, steps = 12 } = {}) {
      await send('touchStart', from)
      if (holdMs > 0) await page.waitForTimeout(holdMs)
      for (let step = 1; step <= steps; step++) {
        await send('touchMove', { x: from.x + ((to.x - from.x) * step) / steps, y: from.y + ((to.y - from.y) * step) / steps })
      }
      await send('touchEnd')
    },
    async tap(point: Point) {
      await send('touchStart', point)
      await send('touchEnd')
    },
  }
}

const LONG_PRESS_MS = 600 // a little more than the app's 400 ms

test.describe('touch drag on a tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true })

  async function blockBox(page: Page) {
    const target = block(page, SATURDAY_SESSION)
    await target.scrollIntoViewIfNeeded()
    return (await target.boundingBox())!
  }

  test('long-press moves a session; Undo puts it back', async ({ page }) => {
    await openPage(page, '/planner')
    const finger = await fingerOn(page)
    const box = await blockBox(page)
    const from = { x: box.x + box.width / 2, y: box.y + 10 }
    await finger.drag(from, { x: from.x, y: from.y - 3 * HOUR_PX }, { holdMs: LONG_PRESS_MS })
    await expect(toast(page, `Moved “Midterm prep: trees and graph traversal” to ${shortDay(saturday)}, 13:00–14:30.`)).toBeVisible()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(block(page, SATURDAY_SESSION)).toHaveAccessibleName(/16:00–17:30/)
  })

  test('long-press on the bottom edge resizes', async ({ page }) => {
    await openPage(page, '/planner')
    const finger = await fingerOn(page)
    const box = await blockBox(page)
    const edge = { x: box.x + box.width / 2, y: box.y + box.height - 4 }
    await finger.drag(edge, { x: edge.x, y: edge.y + HOUR_PX }, { holdMs: LONG_PRESS_MS })
    await expect(toast(page, '“Midterm prep: trees and graph traversal” now lasts 2 h 30 min (16:00–18:30).')).toBeVisible()
  })

  test('a tap opens the details, and a swipe scrolls without moving anything', async ({ page }) => {
    await openPage(page, '/planner')
    const finger = await fingerOn(page)
    let box = await blockBox(page)
    await finger.tap({ x: box.x + box.width / 2, y: box.y + 10 })
    const details = page.getByRole('dialog', { name: 'Midterm prep: trees and graph traversal' })
    await expect(details).toBeVisible()
    await details.getByRole('button', { name: 'Close' }).click()

    box = await blockBox(page)
    const before = await page.evaluate(() => window.scrollY)
    const from = { x: box.x + box.width / 2, y: box.y + 10 }
    await finger.drag(from, { x: from.x, y: from.y - 200 }, { steps: 8 })
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before)
    await expect(block(page, SATURDAY_SESSION)).toHaveAccessibleName(/16:00–17:30/)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

// ── Move (D-050) ──────────────────────────────────────────────────────

test.describe('Move on a phone', () => {
  test.use({ viewport: SIZES.phone })

  test('pick a new day and time; Undo puts it back', async ({ page }) => {
    await openPage(page, '/planner')
    await page.getByRole('group', { name: 'Day' }).getByRole('button', { name: new RegExp(`^${weekdayDayMonth(saturday)}`) }).click()
    await block(page, SATURDAY_SESSION).click()
    const details = page.getByRole('dialog', { name: 'Midterm prep: trees and graph traversal' })
    await details.getByRole('button', { name: 'Move' }).click()
    const day = details.getByRole('combobox', { name: 'Day' })
    await expect(day).toBeFocused()
    await expect(day).toHaveValue(dateOnly(saturday))
    await details.getByRole('combobox', { name: 'Start time' }).selectOption({ label: '13:00' })
    await expect(details.getByText('Ends at 14:30.', { exact: false })).toBeVisible()
    expect(await hasHorizontalOverflow(page)).toBe(false)
    await details.getByRole('button', { name: 'Move session' }).click()
    await expect(details).toBeHidden()
    await expect(toast(page, `Moved “Midterm prep: trees and graph traversal” to ${shortDay(saturday)}, 13:00–14:30.`)).toBeVisible()
    await expect(block(page, SATURDAY_SESSION)).toHaveAccessibleName(/13:00–14:30/)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(block(page, SATURDAY_SESSION)).toHaveAccessibleName(/16:00–17:30/)
  })
})

// ── Deep links and search (D-051) ─────────────────────────────────────

test.describe('deep links', () => {
  test('search finds a session next week and opens it there; closing cleans the URL', async ({ page }) => {
    await openPage(page, '/')
    const search = page.getByRole('combobox', { name: 'Search' })
    await search.click()
    await search.fill('past exam paper')
    const group = page.getByRole('group', { name: /^Study sessions \(1\)$/ })
    await expect(group.getByRole('option')).toContainText(`${shortDay(nextMonday)}, 18:00–19:30`)
    await group.getByRole('option').click()

    await expect(page).toHaveURL(/\/planner\?session=ss-14$/)
    const details = page.getByRole('dialog', { name: 'Midterm prep: past exam paper' })
    await expect(details).toBeVisible()
    await details.getByRole('button', { name: 'Close' }).click()
    await expect(details).toBeHidden() // closed at the first try
    expect(currentPath(page)).toBe('/planner')
    await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toContainText(String(nextMonday.getDate()))
    await expect(block(page, 'CS315: Midterm prep: past exam paper')).toBeVisible()
  })

  test('the search shows a session and a material as just added or deleted, without a reload (D-060)', async ({ page }) => {
    const search = page.getByRole('combobox', { name: 'Search' })
    /** The first results after focusing: without the change signal they'd be the old ones. */
    const firstResults = async (query: string) => {
      await search.click()
      await search.fill(query)
      const results = page.getByRole('listbox', { name: `Results for ${query}` })
      await expect(results.or(page.getByText(`No results for “${query}”`)).first()).toBeVisible()
      const text = (await results.count()) > 0 ? await results.innerText() : ''
      await page.keyboard.press('Escape')
      await search.blur()
      return text
    }
    await openPage(page, '/planner')
    expect(await firstResults('Weekly heaps')).toBe('') // loads the index
    await addWeeklySeries(page)
    await expect(toast(page, /^Added 4 sessions of /)).toBeVisible()
    expect(await firstResults('Weekly heaps')).toContain('Weekly heaps review')
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(toast(page, 'Change undone.')).toBeVisible()
    expect(await firstResults('Weekly heaps')).toBe('')

    await navigateInApp(page, '/materials')
    await page.getByRole('main').getByRole('button', { name: 'Upload material' }).click()
    const form = page.getByRole('dialog', { name: 'Upload material' })
    await form.getByRole('button', { name: 'Add link' }).first().click()
    await form.getByRole('combobox', { name: 'Course' }).selectOption({ label: 'CS315 · Database Systems' })
    await form.getByRole('textbox', { name: 'Web address' }).fill('example.edu/cursors')
    await form.getByRole('textbox', { name: 'Title' }).fill('SQL cursors')
    await form.getByRole('button', { name: 'Add link' }).last().click()
    await expect(form).toBeHidden()
    expect(await firstResults('SQL cursors')).toContain('SQL cursors')
  })

  test('an unknown session shows this week and says so', async ({ page }) => {
    await openPage(page, '/planner?session=nope')
    await expect(toast(page, 'That study session couldn’t be found.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page).toHaveURL(/\/planner$/)
  })

  test('?week= opens that week (any day of it); an invalid one shows this week', async ({ page }) => {
    await openPage(page, `/planner?week=${dateOnly(weekday(10))}`) // Thursday next week
    await expect(block(page, 'CS315: Midterm prep: past exam paper')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'false')
    // The link stays until the week changes
    expect(currentPath(page)).toBe(`/planner?week=${dateOnly(weekday(10))}`)
    await page.getByRole('button', { name: 'Today' }).click()
    await expect(page).toHaveURL(/\/planner$/)

    await openPage(page, '/planner?week=someday')
    await expect(toast(page, 'That link’s week isn’t a valid date, so this week is shown.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true')
  })
})

// ── Look (light and dark, three sizes) ────────────────────────────────

const LOOK_SIZES = { laptop: SIZES.laptop, tablet: { width: 768, height: 1024 }, phone: SIZES.phone }

for (const [sizeName, viewport] of Object.entries(LOOK_SIZES)) {
  for (const theme of THEMES) {
    test.describe(`${sizeName}, ${theme}`, () => {
      test.use({ viewport, theme })

      test('the repeat section and Move fit, with no sideways scroll', async ({ page }) => {
        await openPage(page, '/planner')
        await page.getByRole('main').getByRole('button', { name: 'Add session' }).click()
        const form = page.getByRole('dialog', { name: 'Add study session' })
        await form.getByRole('combobox', { name: 'Repeat' }).selectOption({ label: 'Every 2 weeks' })
        await expect(form.getByRole('group', { name: 'Repeat on' })).toBeVisible()
        await expect(form.getByRole('switch', { name: 'Skip holidays and breaks' })).toBeVisible()
        expect(await hasHorizontalOverflow(page)).toBe(false)
        await form.getByRole('button', { name: 'Cancel' }).click()

        if (sizeName === 'phone') {
          await page.getByRole('group', { name: 'Day' }).getByRole('button', { name: new RegExp(`^${weekdayDayMonth(saturday)}`) }).click()
        }
        await block(page, SATURDAY_SESSION).click()
        const details = page.getByRole('dialog', { name: 'Midterm prep: trees and graph traversal' })
        await details.getByRole('button', { name: 'Move' }).click()
        await expect(details.getByRole('button', { name: 'Move session' })).toBeInViewport()
        expect(await hasHorizontalOverflow(page)).toBe(false)
      })
    })
  }
}
