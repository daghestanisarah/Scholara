/**
 * Deep links: ?item=, ?material=, ?tab=, ?q=, ?conversation=, ?event= and Settings anchors, from a fresh
 * load, from the bell and from the top-bar search; Back/Forward; unknown IDs.
 */
import { currentPath, navigateInApp, openPage, toast } from './support/app'
import { importSampleCalendar } from './support/calendar'
import { expect, test, type Page } from './support/fixtures'

const dialog = (page: Page) => page.getByRole('dialog')

async function openFromBell(page: Page, rowText: string) {
  await page.getByRole('button', { name: /^Notifications/ }).click()
  await page.getByRole('region', { name: 'Notifications' }).getByRole('link', { name: new RegExp(rowText) }).first().click()
}

async function openFromSearch(page: Page, query: string, option: string | RegExp) {
  const search = page.getByRole('combobox', { name: 'Search' })
  await search.click()
  await search.fill(query)
  await page.getByRole('option', { name: option }).first().click()
}

test.describe('Assignments ?item=', () => {
  test('a fresh load opens the details; closing cleans the URL @smoke', async ({ page }) => {
    await openPage(page, '/assignments?item=asg-cs315-2')
    await expect(dialog(page)).toContainText('SQL Lab: Joins and Subqueries')
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toBeHidden()
    expect(currentPath(page)).toBe('/assignments')
  })

  test('from the bell and the search on the same page, with Back/Forward', async ({ page }) => {
    await openPage(page, '/assignments')
    await openFromBell(page, 'Project milestone')
    await expect(page).toHaveURL(/\?item=proj-cs340-1$/)
    await expect(dialog(page)).toContainText('Campus Event Booking')

    // While the details are open the page behind is inert: a click on the bell only lands on the
    // backdrop (which closes the details) and never opens the bell's panel over them
    const bell = await page.getByRole('button', { name: /^Notifications/ }).boundingBox()
    await page.mouse.click(bell!.x + bell!.width / 2, bell!.y + bell!.height / 2)
    await expect(dialog(page)).toBeHidden()
    await expect(page.getByRole('region', { name: 'Notifications' })).toBeHidden()
    await expect(page).toHaveURL(/\/assignments$/)

    await openFromSearch(page, 'SQL Lab', /SQL Lab: Joins and Subqueries/)
    await expect(page).toHaveURL(/\?item=asg-cs315-2$/)
    await expect(dialog(page)).toContainText('SQL Lab')
    await dialog(page).getByRole('button', { name: 'Close' }).first().click()
    await expect(page).toHaveURL(/\/assignments$/)

    await openFromBell(page, 'Grade added')
    await expect(page).toHaveURL(/\?item=asg-cs360-3$/)
    await expect(dialog(page)).toContainText('Routing Algorithms')
    await page.goBack()
    await expect(page).toHaveURL(/\/assignments$/)
    await expect(dialog(page)).toBeHidden()
    await page.goForward()
    await expect(page).toHaveURL(/\?item=asg-cs360-3$/)
    await expect(dialog(page)).toContainText('Routing Algorithms')
  })

  test('an item opened from the list, then a link, shows the linked item', async ({ page }) => {
    await openPage(page, '/assignments')
    await page.getByRole('button', { name: /^Lab 6: Implementing a Min-Heap/ }).click()
    await expect(dialog(page)).toContainText('Lab 6')
    await page.keyboard.press('Escape')
    await openFromBell(page, 'Project milestone')
    await expect(dialog(page)).toContainText('Campus Event Booking')
  })

  test('an unknown item says so and shows the page', async ({ page }) => {
    await openPage(page, '/assignments?item=does-not-exist')
    await expect(toast(page, 'That item is no longer available.')).toBeVisible()
    await expect(dialog(page)).toBeHidden()
  })
})

test.describe('Assignments ?tab= and ?q=', () => {
  test('?tab=overdue opens on that tab', async ({ page }) => {
    await openPage(page, '/assignments?tab=overdue')
    await expect(page.getByRole('button', { name: /^Overdue \d+$/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('main').getByRole('list').first().getByRole('listitem')).toHaveCount(1)
  })

  test('?tab= with an unknown value falls back to All', async ({ page }) => {
    await openPage(page, '/assignments?tab=bogus')
    await expect(page.getByRole('button', { name: /^All \d+$/ })).toHaveAttribute('aria-pressed', 'true')
  })

  test('?q= fills the search box of Assignments, Materials and Courses', async ({ page }) => {
    await openPage(page, '/assignments?q=lab')
    await expect(page.getByRole('searchbox', { name: 'Search assignments by title' })).toHaveValue('lab')
    await openPage(page, '/materials?q=heaps')
    await expect(page.getByRole('searchbox', { name: /^Search materials/ })).toHaveValue('heaps')
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
    await openPage(page, '/courses?q=database')
    await expect(page.getByRole('searchbox')).toHaveValue('database')
  })

  test('the search\'s "See all" opens the list page with the query', async ({ page }) => {
    await openPage(page, '/')
    const search = page.getByRole('combobox', { name: 'Search' })
    await search.click()
    await search.fill('week')
    await page.getByRole('option', { name: /^See all \d+ in Study Materials$/ }).click()
    await expect(page).toHaveURL(/\/materials\?q=week$/)
    await expect(page.getByRole('searchbox', { name: /^Search materials/ })).toHaveValue('week')
  })
})

test.describe('Study Materials ?material=', () => {
  test('from the bell (with ?course=), the search, and Back', async ({ page }) => {
    await openPage(page, '/materials?course=course-cs301')
    await openFromBell(page, 'New lecture slides')
    await expect(page).toHaveURL(/material=mat-cs301-w11-slides/)
    await expect(dialog(page)).toContainText('Week 11: Dynamic Programming I')
    await page.keyboard.press('Escape')
    await expect(page).not.toHaveURL(/material=/)

    await openFromSearch(page, 'Heaps and Priority', /Week 10: Heaps and Priority Queues/)
    await expect(dialog(page)).toContainText('Heaps and Priority Queues')
    await dialog(page).getByRole('button', { name: 'Close' }).first().click()
    await expect(page).not.toHaveURL(/material=/)

    await openFromBell(page, 'New lecture slides')
    await expect(dialog(page)).toContainText('Week 11')
    await page.goBack()
    await expect(dialog(page)).toBeHidden()
    await expect(page).not.toHaveURL(/material=/)
  })

  test('an unknown material says so', async ({ page }) => {
    await openPage(page, '/materials?material=nope')
    await expect(toast(page, 'That material is no longer available.')).toBeVisible()
    await expect(dialog(page)).toBeHidden()
  })

  test('an unknown course shows all courses', async ({ page }) => {
    await openPage(page, '/materials?course=nope')
    await expect(page.getByRole('button', { name: /^All courses: \d+ materials$/ })).toHaveAttribute('aria-pressed', 'true')
  })
})

test.describe('AI Assistant ?conversation=', () => {
  test('opens the conversation; an unknown one says so', async ({ page }) => {
    await openPage(page, '/assistant?conversation=conv-1')
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText('Heaps: sift-up vs sift-down')
    await openPage(page, '/assistant?conversation=gone')
    await expect(toast(page, 'This conversation is no longer available.')).toBeVisible()
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText('New conversation')
  })
})

test.describe('Semester calendar ?event=', () => {
  test('opens a date from the search; an unknown date says so', async ({ page }) => {
    await importSampleCalendar(page)
    await openFromSearch(page, 'holiday', /Public holiday/)
    await expect(page).toHaveURL(/\/calendar\?event=/)
    await expect(dialog(page)).toContainText('Public holiday')
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/calendar$/)

    // The page removes the unknown id at once (replace): wait for the final state, not the pushed URL
    await navigateInApp(page, '/calendar?event=nope', '/calendar')
    await expect(toast(page, 'That date is no longer in your calendar.')).toBeVisible()
    await expect(page).toHaveURL(/\/calendar$/)
  })
})

test.describe('Settings anchors', () => {
  for (const [anchor, heading] of [
    ['settings-profile', 'Profile'],
    ['settings-notifications', 'Notifications'],
    ['settings-calendar', 'Semester calendar'],
    ['settings-study', 'Study preferences'],
  ] as const) {
    test(`#${anchor} scrolls to ${heading}`, async ({ page }) => {
      await openPage(page, `/settings#${anchor}`)
      const target = page.locator(`#${anchor}`)
      await expect(target).toBeInViewport()
      await expect(target).toContainText(heading)
    })
  }

  test('the profile menu links to Settings sections', async ({ page }) => {
    await openPage(page, '/planner')
    await page.getByRole('button', { name: /^Account menu for/ }).click()
    await page.getByRole('link', { name: 'Change photo' }).click()
    await expect(page).toHaveURL(/\/settings#settings-photo$/)
    await expect(page.locator('#settings-photo')).toBeInViewport()
  })
})
