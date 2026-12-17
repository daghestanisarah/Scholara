/** Semester calendar (D-037, D-038): import (file, .ics, paste, PDF demo), review, save, replace, edit. */
import { NOW } from '../now'
import { addDays, dateOnly, monthName, weekday, weekdayDayMonth } from '../dates'
import { asksBeforeClosing, navigateInApp, openPage, toast } from './support/app'
import { SAMPLE_DATE_COUNT, calendarFile, chooseCalendarFile, importSampleCalendar } from './support/calendar'
import { expect, test, type Page } from './support/fixtures'

const main = (page: Page) => page.getByRole('main')
const findDates = (page: Page) => page.getByRole('button', { name: 'Find important dates' })

async function pasteText(page: Page, text: string) {
  await page.getByRole('button', { name: 'Paste text instead' }).click()
  await expect(main(page).getByRole('textbox')).toBeFocused()
  await main(page).getByRole('textbox').fill(text)
}

/** "14–20 Dec", or "28 Dec – 3 Jan" across months. */
function weekRange(monday: Date): string {
  const sunday = addDays(monday, 6)
  const short = (date: Date) => date.toLocaleDateString('en-GB', { month: 'short' })
  return monday.getMonth() === sunday.getMonth()
    ? `${monday.getDate()}–${sunday.getDate()} ${short(sunday)}`
    : `${monday.getDate()} ${short(monday)} – ${sunday.getDate()} ${short(sunday)}`
}

/** "28 September 2026", the way a calendar would write it. */
function dayMonthYear(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

test.describe('import errors', () => {
  test('wrong file type, a renamed file, an empty paste and text without dates', async ({ page }) => {
    await openPage(page, '/calendar/import')
    await page.locator('input[type=file]').setInputFiles(calendarFile('notes.txt'))
    await expect(main(page)).toContainText('.txt files can’t be read')

    await chooseCalendarFile(page, 'renamed.pdf')
    await findDates(page).click()
    await expect(main(page)).toContainText('“renamed.pdf” doesn’t look like a real PDF file')

    await page.getByRole('button', { name: 'Paste text instead' }).click()
    await findDates(page).click()
    await expect(main(page)).toContainText('Paste the text of your academic calendar first.')
    await main(page).getByRole('textbox').fill('Welcome to the university\nNo dates here')
    await findDates(page).click()
    await expect(main(page)).toContainText('No dates were found in this text.')
  })
})

test.describe('.ics import', () => {
  test('review, edit a row, save, then the calendar page @smoke', async ({ page }) => {
    await openPage(page, '/calendar/import')
    await chooseCalendarFile(page, 'fall.ics')
    await findDates(page).click()
    await expect(page.getByRole('heading', { name: 'Step 2 of 2 · Check the dates' })).toBeFocused()
    await expect(main(page)).toContainText('We found 3 dates. Check that they look right, then save.')
    await expect(main(page)).not.toContainText('Demo: these dates')
    await expect(main(page)).toContainText('December 2026')
    await expect(main(page)).toContainText('January 2027')

    const edit = page.getByRole('button', { name: 'Edit Winter break' })
    await expect(edit).toHaveAttribute('aria-expanded', 'false')
    await edit.click()
    await expect(edit).toHaveAttribute('aria-expanded', 'true')
    await expect(main(page)).toContainText('Found as: Winter break · 20261228 – 20270104')
    await edit.click()
    await expect(edit).toHaveAttribute('aria-expanded', 'false')
    await page.getByRole('button', { name: 'Expand all' }).click()
    await expect(page.getByRole('button', { name: 'Collapse all' })).toBeVisible()

    await page.getByRole('button', { name: 'Save calendar (3)' }).click()
    await expect(page).toHaveURL(/\/calendar$/)
    await expect(toast(page, 'Saved 3 dates to your semester calendar.')).toBeVisible()
    await expect(main(page).getByRole('link', { name: 'Replace calendar' })).toBeVisible()
    await expect(main(page)).toContainText('Last day to withdraw')
  })
})

test.describe('pasted text', () => {
  test('vague dates get a calm note and stay open; untick, then save', async ({ page }) => {
    const nextMonday = weekday(7)
    // Classes start 11 weeks before next Monday, so "Week 12" is next week (28 Sept 2026 at the default date)
    await openPage(page, '/calendar/import')
    await pasteText(
      page,
      `Fall 2026 Academic Calendar\nClasses start: ${dayMonthYear(addDays(nextMonday, -77))}\nMidterm exams: November\nSpring registration opens: Week 12\nWinter break 28 Dec – 3 Jan\nSome junk`,
    )
    await findDates(page).click()
    await expect(main(page)).toContainText('We found 4 dates. 2 need a quick check.')
    await expect(main(page)).toContainText('2 lines had no date and were skipped.')
    await expect(main(page)).toContainText('Only the month is given. Scholara will plan for the start of November.')
    await expect(main(page)).toContainText(`Only the week is given. Scholara will plan for ${weekdayDayMonth(nextMonday)}.`)
    await expect(main(page).getByRole('combobox').filter({ has: page.getByRole('option', { name: `Week 12 · ${weekRange(nextMonday)}`, selected: true }) })).toHaveCount(1)
    // Neutral notes: no amber or red in the review
    await expect(main(page).locator('fieldset .text-warning, fieldset .text-danger')).toHaveCount(0)

    await main(page).getByRole('checkbox').first().uncheck()
    await page.getByRole('button', { name: 'Save calendar (3)' }).click()
    await expect(toast(page, 'Saved 3 dates to your semester calendar.')).toBeVisible()
  })

  // Regression: "Week N" used to be read from the student's current week while the review counted
  // from the pasted "Classes start", so the week changed when the two differed
  test('a teaching week follows the pasted classes-start date', async ({ page }) => {
    const pastedWeekOne = addDays(weekday(7), -84) // one week before the week the app assumes
    await openPage(page, '/calendar/import')
    await pasteText(page, `Classes start: ${dayMonthYear(pastedWeekOne)}\nReading week: Week 3`)
    await findDates(page).click()
    const weekThree = addDays(pastedWeekOne, 14)
    await expect(main(page).getByRole('combobox').filter({ has: page.getByRole('option', { name: `Week 3 · ${weekRange(weekThree)}`, selected: true }) })).toHaveCount(1)
  })

  test('leaving the import with unsaved text asks first', async ({ page }) => {
    await openPage(page, '/calendar/import')
    await pasteText(page, 'Exam day 18 Dec 2026')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Overview' }).click()
    const dialog = page.getByRole('dialog', { name: 'Leave without saving?' })
    await dialog.getByRole('button', { name: 'Stay on this page' }).click()
    await expect(main(page).getByRole('textbox')).toHaveValue('Exam day 18 Dec 2026')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Overview' }).click()
    await dialog.getByRole('button', { name: 'Leave without saving' }).click()
    await expect(page).toHaveURL(/\/$/)
  })

  test('closing the tab with unsaved text asks first', async ({ page }) => {
    await openPage(page, '/calendar/import')
    await pasteText(page, 'Exam day 18 Dec 2026')
    expect(await asksBeforeClosing(page)).toBe(true)
  })
})

test.describe('PDF demo (sample calendar)', () => {
  test('cancel while reading keeps the file; then the sample is reviewed and saved', async ({ page }) => {
    await openPage(page, '/calendar/import')
    await chooseCalendarFile(page, 'calendar.pdf')
    await findDates(page).click()
    await expect(page.getByRole('status').filter({ hasText: 'Reading your calendar…' })).toBeFocused()
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(main(page)).toContainText('Step 1 of 2')
    await expect(main(page)).toContainText('calendar.pdf')

    await findDates(page).click()
    await expect(main(page)).toContainText('Demo: these dates come from a sample calendar, not your file.')
    await expect(main(page)).toContainText(`We found ${SAMPLE_DATE_COUNT} dates. 3 need a quick check.`)
    // Midterms and finals come by month (the months of the first exact midterm and final in the mock data)
    await expect(main(page)).toContainText(`Only the month is given. Scholara will plan for the start of ${monthName(addDays(NOW, 6))}.`)
    await expect(main(page)).toContainText(`Only the month is given. Scholara will plan for the start of ${monthName(addDays(NOW, 24))}.`)
    await page.getByRole('button', { name: `Save calendar (${SAMPLE_DATE_COUNT})` }).click()
    await expect(page).toHaveURL(/\/calendar$/)
    const comingUp = main(page).locator('section, div').filter({ has: page.getByRole('heading', { name: 'Coming up' }) }).last()
    await expect(comingUp).toContainText('Midterm exams')
  })

  test('replace: a second import says it replaces the current calendar', async ({ page }) => {
    await importSampleCalendar(page)
    await main(page).getByRole('link', { name: 'Replace calendar' }).click()
    await chooseCalendarFile(page, 'fall.ics')
    await findDates(page).click()
    await expect(main(page)).toContainText(`Saving replaces your current calendar (${SAMPLE_DATE_COUNT} dates).`)
    await page.getByRole('button', { name: 'Save calendar (3)' }).click()
    await expect(toast(page, 'Saved 3 dates to your semester calendar.')).toBeVisible()
    await expect(main(page)).not.toContainText('Public holiday')
  })
})

test.describe('calendar page', () => {
  test('open a date, delete it and add one', async ({ page }) => {
    await importSampleCalendar(page)
    await main(page).getByRole('button', { name: /^Public holiday/ }).first().click()
    const details = page.getByRole('dialog', { name: /Public holiday/ })
    await expect(details).toContainText('From your uploaded calendar')
    await details.getByRole('button', { name: 'Delete' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete date' }).click()
    await expect(toast(page, /^Deleted “Public holiday/)).toBeVisible()
    await expect(main(page).getByRole('button', { name: /^Public holiday/ })).toHaveCount(0)

    await main(page).getByRole('button', { name: 'Add date' }).click()
    const form = page.getByRole('dialog', { name: 'Add a date' })
    await form.getByRole('button', { name: 'Add date' }).click()
    await expect(form.getByRole('textbox', { name: 'Name' })).toHaveAttribute('aria-invalid', 'true')
    await form.getByRole('textbox', { name: 'Name' }).fill('Graduation fair')
    await form.getByLabel('Date', { exact: true }).fill(dateOnly(addDays(NOW, 7)))
    await form.getByRole('button', { name: 'Add date' }).click()
    await expect(form).toBeHidden()
    await expect(main(page)).toContainText('Graduation fair')
  })

  test('month navigation and keyboard access to a date', async ({ page }) => {
    await importSampleCalendar(page)
    const heading = page.locator('#calendar-month-heading')
    const month = await heading.textContent()
    await page.getByRole('button', { name: 'Next month' }).click()
    await expect(heading).not.toHaveText(month!)
    await page.getByRole('button', { name: 'Previous month' }).click()
    await expect(heading).toHaveText(month!)
    await page.getByRole('button', { name: 'Next month' }).focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('Settings shows the calendar and can remove it', async ({ page }) => {
    await importSampleCalendar(page)
    await navigateInApp(page, '/settings')
    const region = page.getByRole('region', { name: 'Semester calendar' })
    await expect(region).toContainText(`${SAMPLE_DATE_COUNT} dates`)
    await region.getByRole('button', { name: /^Remove/ }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Remove calendar' }).click()
    await expect(toast(page, 'Semester calendar removed.')).toBeVisible()
    await expect(region.getByRole('link', { name: 'Upload semester calendar' })).toBeVisible()
  })
})
