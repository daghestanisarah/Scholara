/** Overview (D-032, D-033, D-036, D-037): greeting, subtitle, focus card, timeline, plan, exams, pace, reminders. */
import { NOW } from '../now'
import { weekday, weekdayDayMonth } from '../dates'
import { navigateInApp, openPage, pageHeading, toast } from './support/app'
import { importSampleCalendar } from './support/calendar'
import { expect, test } from './support/fixtures'

const fullDate = NOW.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const atHour = (hour: number) => {
  const date = new Date(NOW)
  date.setHours(hour, 0, 0, 0)
  return date
}

test('greeting, date and calm subtitle @smoke', async ({ page }) => {
  await openPage(page, '/')
  await expect(pageHeading(page)).toHaveText('Good morning, Lina')
  await expect(page.getByText(fullDate, { exact: true })).toBeVisible()
  await expect(page.getByText('One study session today, about 1 hour. One thing needs your attention.')).toBeVisible()
  // Colour budget: nothing red on the Overview
  await expect(page.getByRole('main').locator('.text-danger')).toHaveCount(0)
})

test('focus card: mark as submitted, then Undo', async ({ page }) => {
  await openPage(page, '/')
  const card = page.getByRole('region', { name: 'Needs your attention' })
  await expect(card).toContainText('SQL Lab: Joins and Subqueries')
  await expect(card.getByRole('link', { name: 'Open SQL Lab: Joins and Subqueries' })).toHaveAttribute('href', '/assignments?item=asg-cs315-2')
  await expect(page.getByRole('button', { name: 'Notifications, 5 unread' })).toBeVisible()

  await card.getByRole('button', { name: 'Mark as submitted' }).click()
  await expect(toast(page, 'Marked “SQL Lab: Joins and Subqueries” as submitted.')).toBeVisible()
  await expect(card).toHaveCount(0)
  await expect(page.getByText('Nothing overdue. You’re on top of things.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Notifications, 4 unread' })).toBeVisible()

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(toast(page, 'Change undone.')).toBeVisible()
  await expect(card).toBeVisible()
  await expect(page.getByRole('button', { name: 'Notifications, 5 unread' })).toBeVisible()
})

test('this week: one link per day to the planner, today marked', async ({ page }) => {
  await openPage(page, '/')
  const days = page.getByRole('main').getByRole('link', { name: /^\w+day \d+ \w+(, today)?: / })
  await expect(days).toHaveCount(7)
  for (let i = 0; i < 7; i++) {
    await expect(days.nth(i)).toHaveAccessibleName(new RegExp(`^${weekdayDayMonth(weekday(i))}${i === 2 ? ', today' : ''}: `))
    await expect(days.nth(i)).toHaveAttribute('href', '/planner')
  }
  await expect(days.nth(1)).toHaveAccessibleName(/1 hour missed\. Due: CS315 SQL Lab: Joins and Subqueries\.$/)
  await expect(page.getByText('4 of 12.5 h studied')).toBeVisible()
  await days.nth(2).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/planner$/)
})

test('today’s plan: tick a session, the subtitle follows, then Coming up appears', async ({ page }) => {
  await openPage(page, '/')
  const plan = page.getByRole('main').locator('div').filter({ has: page.getByRole('heading', { name: 'Today’s study plan' }) }).filter({ has: page.getByRole('list') }).last()
  await expect(plan.getByText('0 of 1 done')).toBeVisible()
  // A session is left today: only today, no "Coming up" (keeps the Overview short)
  await expect(plan.getByText('Coming up', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Mark “Homework 7: eigenvalue problems 1–6” as completed' }).click()
  await expect(plan.getByText('1 of 1 done')).toBeVisible()
  await expect(page.getByText(/^You finished today’s study session\./)).toBeVisible()
  // All of today done: the next session shows under "Coming up"
  await expect(plan.getByText('Coming up', { exact: true })).toBeVisible()
  await expect(plan).toContainText('Homework 7: diagonalization and Markov chain')
})

test('next exam and course pace', async ({ page }) => {
  await openPage(page, '/')
  // The card: the innermost element holding both its heading and its countdown
  const nextExam = page
    .getByRole('main')
    .locator('div')
    .filter({ has: page.getByRole('heading', { name: 'Next exam' }) })
    .filter({ hasText: 'minutes' })
    .last()
  await expect(nextExam).toContainText(/6\s*days to go/)
  await expect(nextExam).toContainText('Midterm Exam')
  await expect(nextExam).toContainText('Then: CS301 Midterm Exam in 11 days')
  const pace = page.getByRole('main').getByRole('link', { name: /^(CS|MATH)\d+ .*: (Start today|Start tomorrow|Needs time|On track)\./ })
  await expect(pace).toHaveCount(3)
  await expect(pace.first()).toHaveAccessibleName(/^CS315 Database Systems: Start today\./)
  await page.getByRole('button', { name: 'Show all 5 courses' }).click()
  await expect(pace).toHaveCount(5)
})

test.describe('in the evening', () => {
  test.use({ now: atHour(21) })

  test('"Start today" reads "Start tomorrow" from 20:00', async ({ page }) => {
    await openPage(page, '/')
    await expect(pageHeading(page)).toHaveText('Good evening, Lina')
    await expect(page.getByRole('main').getByRole('link', { name: /: Start tomorrow\./ }).first()).toBeVisible()
    await expect(page.getByRole('main').getByRole('link', { name: /: Start today\./ })).toHaveCount(0)
  })
})

test('reminders: the 3 newest unread, "2 more" opens the bell', async ({ page }) => {
  await openPage(page, '/')
  const reminders = page.getByRole('main').getByRole('link', { name: /\(unread\)/ })
  await expect(reminders).toHaveCount(3)
  await page.getByRole('button', { name: '2 more in notifications' }).click()
  await expect(page.getByRole('region', { name: 'Notifications' })).toBeVisible()
})

test('semester calendar: setup card, then dates on the timeline', async ({ page }) => {
  await openPage(page, '/')
  await expect(page.getByRole('heading', { name: 'Set up your semester' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Upload semester calendar' })).toHaveAttribute('href', '/calendar/import')

  await importSampleCalendar(page)
  await navigateInApp(page, '/')
  // The checklist stays until every step is done (D-046); the calendar step is now done
  await expect(page.getByRole('listitem').filter({ hasText: 'Semester calendar imported' })).toContainText('(done)')
  await expect(page.getByRole('link', { name: 'Upload semester calendar' })).toHaveCount(0)
  const thursday = page.getByRole('main').getByRole('link', { name: new RegExp(`^${weekdayDayMonth(weekday(3))}`) })
  await expect(thursday).toHaveAccessibleName(/Public holiday/)
})
