/**
 * Study Planner (D-022, D-039): summary, create, drag (schedule, move, resize) with Undo, overlaps,
 * complete, delete, classes, holidays and the phone agenda.
 * Sessions in the mock data are relative to today, so the frozen week always looks the same.
 */
import { dateOnly, shortDay, weekday, weekdayDayMonth } from '../dates'
import { navigateInApp, openPage, toast } from './support/app'
import { importSampleCalendar } from './support/calendar'
import { expect, test, type Page } from './support/fixtures'

const HOUR_PX = 56 // HOUR_HEIGHT_PX in the planner
const block = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}\\.`) })
const saturday = weekday(5)

/** Drags with the mouse from one point to another in small steps (Pointer Events drag, D-022). */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 4, from.y + 4, { steps: 2 })
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await page.mouse.up()
}

/** A point inside a session block, `hours` below its top edge (+ a few pixels). */
async function pointIn(page: Page, name: string, hours = 0) {
  const box = (await block(page, name).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + 6 + hours * HOUR_PX }
}

test.describe('week view', () => {
  test('summary and sessions of the week @smoke', async ({ page }) => {
    await openPage(page, '/planner')
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { level: 2 }).first()).toHaveText(/^\d+( \w{3})?( \d{4})?\s–\s\d+ \w{3} \d{4}$/)
    await expect(main.getByRole('definition').filter({ hasText: /^[\d.]+ h$/ }).first()).toHaveText('12.5 h')
    await expect(main.getByRole('button', { name: /^CS\d+: |^MATH250: / })).toHaveCount(10)
    await expect(page.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true')

    await page.getByRole('button', { name: 'Next week' }).click()
    await expect(page.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'false')
    await page.getByRole('button', { name: 'Today' }).click()
    await expect(block(page, 'MATH250: Homework 7: eigenvalue problems 1–6')).toBeVisible()
  })

  test('classes are shown, and "Show classes" hides them', async ({ page }) => {
    await openPage(page, '/planner')
    const toggle = page.getByRole('button', { name: 'Show classes' })
    const wednesdayClasses = page.getByText(/^Classes on Wednesday: /)
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(wednesdayClasses).toContainText('CS301 Lecture, 10:00–11:30, Engineering Hall 210')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(wednesdayClasses).toHaveCount(0)
  })
})

test.describe('create, complete and delete', () => {
  test('add a session with the form, with validation', async ({ page }) => {
    await openPage(page, '/planner')
    await page.getByRole('main').getByRole('button', { name: 'Add session' }).click()
    const form = page.getByRole('dialog', { name: 'Add study session' })
    await form.getByRole('button', { name: 'Add session' }).click()
    await expect(form.getByRole('combobox', { name: 'Course' })).toHaveAttribute('aria-invalid', 'true')
    await expect(form.getByRole('textbox', { name: 'Topic' })).toHaveAttribute('aria-invalid', 'true')

    await form.getByRole('combobox', { name: 'Course' }).selectOption({ label: 'CS301 · Data Structures and Algorithms' })
    await form.getByRole('textbox', { name: 'Topic' }).fill('Graph practice')
    await form.getByRole('textbox', { name: 'Date' }).fill(dateOnly(saturday))
    await form.getByRole('textbox', { name: 'Start time' }).fill('07:00')
    await form.getByRole('combobox', { name: 'Duration' }).selectOption({ label: '2 h' })
    await form.getByRole('button', { name: 'Add session' }).click()

    await expect(form).toBeHidden()
    await expect(toast(page, `Added “Graph practice” on ${shortDay(saturday)}, 07:00–09:00.`)).toBeVisible()
    await expect(block(page, 'CS301: Graph practice')).toBeVisible()
    await expect(page.getByRole('main').getByRole('definition').filter({ hasText: /^[\d.]+ h$/ }).first()).toHaveText('14.5 h')
  })

  test('a start in the past is refused', async ({ page }) => {
    await openPage(page, '/planner')
    await page.getByRole('main').getByRole('button', { name: 'Add session' }).click()
    const form = page.getByRole('dialog', { name: 'Add study session' })
    await form.getByRole('combobox', { name: 'Course' }).selectOption({ index: 1 })
    await form.getByRole('textbox', { name: 'Topic' }).fill('Too late')
    await form.getByRole('textbox', { name: 'Date' }).fill(dateOnly(weekday(0)))
    await form.getByRole('textbox', { name: 'Start time' }).fill('07:00')
    await form.getByRole('button', { name: 'Add session' }).click()
    await expect(form.getByText('Choose a start time that isn’t in the past.')).toBeVisible()
  })

  test('the form warns live about a class at that time', async ({ page }) => {
    await openPage(page, '/planner')
    await page.getByRole('main').getByRole('button', { name: 'Add session' }).click()
    const form = page.getByRole('dialog', { name: 'Add study session' })
    await form.getByRole('combobox', { name: 'Course' }).selectOption({ index: 1 })
    await form.getByRole('textbox', { name: 'Topic' }).fill('Between lectures')
    await form.getByRole('textbox', { name: 'Date' }).fill(dateOnly(weekday(2)))
    await form.getByRole('textbox', { name: 'Start time' }).fill('10:00')
    const warning = form.getByRole('alert').filter({ hasText: 'This time overlaps a class' })
    await expect(warning).toContainText('Class: CS301 Lecture, 10:00–11:30, Engineering Hall 210')
    await form.getByRole('button', { name: 'Save anyway' }).click()
    await expect(form).toBeHidden()
    await expect(block(page, 'CS301: Between lectures')).toBeVisible()
  })

  test('complete, then un-complete, then delete with confirmation', async ({ page }) => {
    await openPage(page, '/planner')
    await block(page, 'MATH250: Homework 7: eigenvalue problems 1–6').click()
    const details = page.getByRole('dialog', { name: 'Homework 7: eigenvalue problems 1–6' })
    await details.getByRole('button', { name: 'Mark as completed' }).click()
    await expect(toast(page, 'Marked “Homework 7: eigenvalue problems 1–6” as completed.')).toBeVisible()
    await expect(details.getByRole('definition').filter({ hasText: 'Completed' })).toBeVisible()
    await details.getByRole('button', { name: 'Mark as not completed' }).click()
    await expect(toast(page, '“Homework 7: eigenvalue problems 1–6” is no longer marked completed.')).toBeVisible()

    await details.getByRole('button', { name: 'Delete' }).click()
    await expect(details.getByText('Delete this study session?')).toBeVisible()
    await details.getByRole('button', { name: 'Keep session' }).click()
    await expect(details.getByText('Delete this study session?')).toBeHidden()
    await details.getByRole('button', { name: 'Delete' }).click()
    await details.getByRole('button', { name: 'Delete session' }).click()
    await expect(details).toBeHidden()
    await expect(toast(page, 'Deleted “Homework 7: eigenvalue problems 1–6”.')).toBeVisible()
    await expect(block(page, 'MATH250: Homework 7: eigenvalue problems 1–6')).toHaveCount(0)
  })
})

test.describe('drag and drop with Undo', () => {
  // Tall window: the whole 07:00–22:00 grid fits, so drags never need to scroll
  test.use({ viewport: { width: 1440, height: 1700 } })

  test('move a session and undo it @smoke', async ({ page }) => {
    await openPage(page, '/planner')
    const name = 'CS301: Midterm prep: trees and graph traversal'
    const from = await pointIn(page, name)
    await drag(page, from, { x: from.x, y: from.y - 3 * HOUR_PX }) // 16:00 → 13:00
    await expect(toast(page, `Moved “Midterm prep: trees and graph traversal” to ${shortDay(saturday)}, 13:00–14:30.`)).toBeVisible()
    await expect(block(page, name)).toHaveAccessibleName(/13:00–14:30/)

    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(toast(page, 'Change undone.')).toBeVisible()
    await expect(block(page, name)).toHaveAccessibleName(/16:00–17:30/)
  })

  test('resize a session and undo it', async ({ page }) => {
    await openPage(page, '/planner')
    const name = 'CS301: Midterm prep: trees and graph traversal'
    const box = (await block(page, name).boundingBox())!
    const edge = { x: box.x + box.width / 2, y: box.y + box.height - 3 }
    await drag(page, edge, { x: edge.x, y: edge.y + HOUR_PX }) // ends 18:30
    await expect(toast(page, '“Midterm prep: trees and graph traversal” now lasts 2 h 30 min (16:00–18:30).')).toBeVisible()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(block(page, name)).toHaveAccessibleName(/16:00–17:30 \(1 h 30 min\)/)
  })

  test('schedule a To Schedule item by dragging, and undo it', async ({ page }) => {
    await openPage(page, '/planner')
    const item = page.getByRole('complementary', { name: 'To Schedule' }).getByText('Week 11: Dynamic Programming I', { exact: true })
    const itemBox = (await item.boundingBox())!
    const target = await pointIn(page, 'CS301: Midterm prep: trees and graph traversal', -3) // Saturday 13:00
    await drag(page, { x: itemBox.x + 10, y: itemBox.y + itemBox.height / 2 }, target)
    await expect(toast(page, `Scheduled “Week 11: Dynamic Programming I” for ${shortDay(saturday)}, 13:00–14:30.`)).toBeVisible()
    await expect(block(page, 'CS301: Review: Week 11: Dynamic Programming I').or(page.getByRole('button', { name: /^CS301: .*Dynamic Programming I\. / }))).toBeVisible()
    await expect(page.getByRole('complementary', { name: 'To Schedule' }).getByText('Week 11: Dynamic Programming I', { exact: true })).toHaveCount(0)

    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(toast(page, 'Change undone.')).toBeVisible()
    await expect(page.getByRole('complementary', { name: 'To Schedule' }).getByText('Week 11: Dynamic Programming I', { exact: true })).toBeVisible()
  })

  test('a drop onto another session asks first: Cancel, then Keep both and Undo', async ({ page }) => {
    await openPage(page, '/planner')
    const name = 'CS301: Midterm prep: trees and graph traversal'
    const from = await pointIn(page, name)
    const overlap = { x: from.x, y: from.y - 5.5 * HOUR_PX } // 10:30, over "Clinic DB" (10:00–11:30)

    await drag(page, from, overlap)
    const dialog = page.getByRole('dialog', { name: 'This overlaps another session' })
    await expect(dialog).toContainText('CS315 · Clinic DB: create tables and constraints (10:00–11:30)')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(block(page, name)).toHaveAccessibleName(/16:00–17:30/)

    await drag(page, await pointIn(page, name), overlap)
    await dialog.getByRole('button', { name: 'Keep both' }).click()
    await expect(block(page, name)).toHaveAccessibleName(/10:30–12:00/)
    await expect(block(page, 'CS315: Clinic DB: create tables and constraints')).toBeVisible()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(block(page, name)).toHaveAccessibleName(/16:00–17:30/)
  })

  test('a drop onto a class says so', async ({ page }) => {
    await openPage(page, '/planner')
    // Today's MATH250 session (20:00) dragged to 10:00, during the CS301 lecture (10:00–11:30)
    const name = 'MATH250: Homework 7: eigenvalue problems 1–6'
    const from = await pointIn(page, name)
    await drag(page, from, { x: from.x, y: from.y - 10 * HOUR_PX })
    const dialog = page.getByRole('dialog', { name: 'This overlaps a class' })
    await expect(dialog).toContainText('Class: CS301 Lecture, 10:00–11:30, Engineering Hall 210')
    await dialog.getByRole('button', { name: 'Schedule anyway' }).click()
    await expect(block(page, name)).toHaveAccessibleName(/10:00–11:00/)
  })

  test('a drop into the past is refused', async ({ page }) => {
    await openPage(page, '/planner')
    const name = 'MATH250: Homework 7: eigenvalue problems 1–6' // today 20:00
    const from = await pointIn(page, name)
    await drag(page, from, { x: from.x, y: from.y - 12 * HOUR_PX }) // 08:00 today, before now (09:00)
    await expect(block(page, name)).toHaveAccessibleName(/20:00–21:00/)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

test.describe('semester calendar in the planner (D-039)', () => {
  test('the holiday has no classes and shows in the dates strip', async ({ page }) => {
    await importSampleCalendar(page)
    await navigateInApp(page, '/planner')
    const thursday = weekday(3)
    await expect(page.getByText(/^Classes on Thursday: /)).toHaveCount(0)
    await expect(page.getByText(/^Classes on Wednesday: /)).toHaveCount(1)
    await expect(page.getByRole('button', { name: /^Public holiday/ }).first()).toBeVisible()
    expect(weekdayDayMonth(thursday)).toMatch(/^Thursday/)
  })
})

test.describe('phone agenda', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('one day at a time, with its classes and sessions', async ({ page }) => {
    await openPage(page, '/planner')
    const days = page.getByRole('group', { name: 'Day' })
    await expect(days.getByRole('button', { name: /, today, / })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('heading', { level: 3, name: `${weekdayDayMonth(weekday(2))} · 1 session` })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: '10:00–11:30 · CS301 Lecture · Engineering Hall 210' })).toBeVisible()

    // Thursday is free in the mock week
    await days.getByRole('button', { name: new RegExp(`^${weekdayDayMonth(weekday(3))}`) }).click()
    await expect(page.getByRole('heading', { level: 3, name: `${weekdayDayMonth(weekday(3))} · nothing planned` })).toBeVisible()
    await expect(page.getByText('A free Thursday')).toBeVisible()

    await days.getByRole('button', { name: new RegExp(`^${weekdayDayMonth(weekday(4))}`) }).click()
    await expect(page.getByRole('heading', { level: 3, name: `${weekdayDayMonth(weekday(4))} · 2 sessions` })).toBeVisible()
    await page.getByRole('button', { name: /^CS315: Normalization exercise\./ }).click()
    await expect(page.getByRole('dialog', { name: 'Normalization exercise' })).toBeVisible()
  })

  test('a new session starts on the chosen day', async ({ page }) => {
    await openPage(page, '/planner')
    await page.getByRole('group', { name: 'Day' }).getByRole('button', { name: new RegExp(`^${weekdayDayMonth(saturday)}`) }).click()
    await page.getByRole('main').getByRole('button', { name: 'Add session' }).click()
    await expect(page.getByRole('dialog', { name: 'Add study session' }).getByRole('textbox', { name: 'Date' })).toHaveValue(dateOnly(saturday))
  })
})
