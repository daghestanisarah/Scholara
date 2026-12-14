/**
 * "Plan for me" (phase 3, D-043–D-046): summary, ghost blocks and review list, Accept / Skip /
 * Accept all with Undo, re-run, shortfalls, exam coverage, the calendar's finals period, the phone
 * agenda, the leave warning, layout, and the Overview's setup checklist.
 * The plan is deterministic and the mock data is relative to the frozen now, so the numbers are stable
 * (the same plan the unit test `studyPlanMock.test.ts` pins).
 */
import { shortDay, weekday, weekdayDayMonth } from '../dates'
import { SIZES, THEMES, hasHorizontalOverflow, navigateInApp, openPage, toast } from './support/app'
import { importSampleCalendar } from './support/calendar'
import { expect, test, type Page } from './support/fixtures'

const WIRESHARK = 'Wireshark Lab: TCP Handshake Analysis'
/** Today (Wednesday) 17:00–17:30: the only time left before the lab's readiness deadline. */
const WIRESHARK_LABEL = `Suggested: CS360 ${WIRESHARK}, ${weekdayDayMonth(weekday(2))} 17:00 to 17:30`
const WIRESHARK_REASON = `Due ${shortDay(weekday(3))}, 23:59; about 1 h left; aiming to finish a day early`

const reviewPanel = (page: Page) => page.getByRole('complementary').filter({ has: page.getByRole('heading', { name: 'Suggested by Scholara' }) })
const reviewItems = (page: Page) => reviewPanel(page).getByRole('article')
const ghostBlocks = (page: Page) => page.getByRole('main').getByRole('button', { name: /^Suggested: / })

/** Opens "Plan for me", checks the summary for the horizon and asks for suggestions. */
async function suggest(page: Page, horizon: 'This week' | 'Next 2 weeks' | 'Until exams' = 'This week', summary?: string | RegExp) {
  await page.getByRole('button', { name: 'Plan for me' }).click()
  const dialog = page.getByRole('dialog', { name: 'Plan for me' })
  await dialog.getByRole('button', { name: horizon }).click()
  if (summary) await expect(dialog.getByTestId('plan-summary')).toHaveText(summary)
  await dialog.getByRole('button', { name: 'Suggest sessions' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Suggested by Scholara' })).toBeFocused()
}

test.describe('review', () => {
  test.use({ viewport: SIZES.desktop })

  test('summary, ghost blocks and the review list @smoke', async ({ page }) => {
    await openPage(page, '/planner')
    await page.getByRole('button', { name: 'Plan for me' }).click()
    const dialog = page.getByRole('dialog', { name: 'Plan for me' })
    await expect(dialog.getByRole('button', { name: 'This week' })).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.getByTestId('plan-summary')).toHaveText('1 exam, 5 assignments, about 17 h')
    await expect(dialog).toContainText('CS301 and CS315 finals have no date yet: import your semester calendar to plan for them.')
    await dialog.getByRole('button', { name: 'Next 2 weeks' }).click()
    await expect(dialog.getByTestId('plan-summary')).toHaveText('3 exams, 7 assignments, 2 projects, about 53 h')
    await dialog.getByRole('button', { name: 'This week' }).click()
    await dialog.getByRole('button', { name: 'Suggest sessions' }).click()

    await expect(page.getByRole('heading', { name: 'Suggested by Scholara' })).toBeFocused()
    await expect(reviewPanel(page)).toContainText('This week · 13 sessions')
    await expect(reviewItems(page)).toHaveCount(13)
    // The grid shows each one as a ghost block (some start at 06:00, before the visible hours)
    await expect(page.getByRole('main')).toContainText('suggestions this week are outside the visible hours')
    await page.getByRole('button', { name: 'Show all hours' }).click()
    await expect(ghostBlocks(page)).toHaveCount(13)
    await expect(ghostBlocks(page).first()).toHaveAccessibleName(WIRESHARK_LABEL)

    const item = reviewItems(page).filter({ hasText: WIRESHARK })
    await expect(item).toContainText(WIRESHARK_REASON)
    // A ghost block leads to its item in the list
    await ghostBlocks(page).first().click()
    await expect(page.getByRole('article', { name: WIRESHARK_LABEL }).last()).toBeFocused()
  })

  test('shortfalls come first; amber only when the deadline is within 2 days', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    const shortfalls = reviewPanel(page).getByRole('list', { name: 'Not enough time' }).getByRole('listitem')
    await expect(shortfalls).toHaveCount(4)
    await expect(shortfalls.first()).toHaveText(`CS360 ${WIRESHARK}: about 30 min short. Add a study day or raise your daily target.`)
    await expect(shortfalls.first()).toHaveClass(/bg-warning-soft/)
    await expect(shortfalls.nth(1)).toHaveClass(/bg-canvas/)
  })

  test('accept, skip, and undo; the reason stays on the session', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    await reviewPanel(page).getByRole('button', { name: `Accept: ${WIRESHARK_LABEL}` }).click()
    await expect(toast(page, `Added “${WIRESHARK}” to your plan.`)).toBeVisible()
    await expect(reviewItems(page)).toHaveCount(12)
    const accepted = page.getByRole('button', { name: new RegExp(`^CS360: ${WIRESHARK}\\.`) })
    await expect(accepted).toBeVisible()

    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(toast(page, 'Change undone.')).toBeVisible()
    await expect(accepted).toHaveCount(0)
    await expect(reviewItems(page)).toHaveCount(13)

    await reviewPanel(page).getByRole('button', { name: `Skip: ${WIRESHARK_LABEL}` }).click()
    await expect(reviewItems(page)).toHaveCount(12)
    await expect(reviewItems(page).filter({ hasText: WIRESHARK })).toHaveCount(0)

    // Accept another one and open it: "Suggested by Scholara: <reason>"
    const first = reviewItems(page).first()
    const title = (await first.getByRole('paragraph').nth(1).textContent()) ?? ''
    await first.getByRole('button', { name: /^Accept: / }).click()
    await expect(toast(page, `Added “${title}” to your plan.`)).toBeVisible()
    await page.getByRole('button', { name: 'Show all hours' }).click()
    await page.getByRole('button', { name: new RegExp(`: ${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.`) }).click()
    const details = page.getByRole('dialog', { name: title })
    await expect(details).toContainText(/Suggested by Scholara: Due .+; about .+ left; aiming to finish/)
  })

  test('accept all, then undo', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    await reviewPanel(page).getByRole('button', { name: 'Accept all' }).click()
    await expect(toast(page, 'Added 13 sessions to your plan.')).toBeVisible()
    await expect(reviewPanel(page)).toContainText('All suggestions reviewed')
    await expect(ghostBlocks(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'Show all hours' }).click()
    await expect(page.getByRole('main').getByRole('button', { name: /^CS\d+: |^MATH250: / })).toHaveCount(26)

    await toast(page, 'Added 13 sessions to your plan.').getByRole('button', { name: 'Undo' }).click()
    await expect(toast(page, 'Change undone.')).toBeVisible()
    await expect(reviewItems(page)).toHaveCount(13)
    await expect(page.getByRole('main').getByRole('button', { name: /^CS\d+: |^MATH250: / })).toHaveCount(13)
  })

  test('running it again keeps accepted sessions and replaces the rest', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    await reviewPanel(page).getByRole('button', { name: `Accept: ${WIRESHARK_LABEL}` }).click()
    await expect(toast(page, `Added “${WIRESHARK}” to your plan.`)).toBeVisible()
    await reviewPanel(page).getByRole('button', { name: /^Skip: / }).first().click()
    await expect(reviewItems(page)).toHaveCount(11)

    await page.getByRole('button', { name: 'Plan for me' }).click()
    await expect(page.getByRole('dialog', { name: 'Plan for me' })).toContainText('Sessions you accepted stay')
    await page.getByRole('dialog', { name: 'Plan for me' }).getByRole('button', { name: 'Suggest sessions' }).click()
    // The skipped one is back; the accepted one is a session, not suggested again
    await expect(reviewItems(page)).toHaveCount(12)
    await expect(page.getByRole('button', { name: new RegExp(`^CS360: ${WIRESHARK}\\.`) })).toBeVisible()
    await expect(reviewItems(page).filter({ hasText: WIRESHARK })).toHaveCount(0)
  })

  test('discard ends the review', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    await reviewPanel(page).getByRole('button', { name: 'Discard suggestions' }).click()
    await expect(page.getByRole('heading', { name: 'Suggested by Scholara' })).toHaveCount(0)
    await expect(ghostBlocks(page)).toHaveCount(0)
  })

  test('leaving during the review asks first', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    const nav = page.getByRole('navigation', { name: 'Main' })
    await nav.getByRole('link', { name: 'Assignments' }).click()
    const warning = page.getByRole('dialog', { name: 'Leave without accepting the suggestions?' })
    await expect(warning).toContainText('The 13 suggestions you haven’t accepted will be lost.')
    await warning.getByRole('button', { name: 'Stay on this page' }).click()
    await expect(page).toHaveURL(/\/planner$/)
    await expect(reviewItems(page)).toHaveCount(13)

    await nav.getByRole('link', { name: 'Assignments' }).click()
    await warning.getByRole('button', { name: 'Leave' }).click()
    await expect(page).toHaveURL(/\/assignments$/)
  })
})

test.describe('inputs', () => {
  test.use({ viewport: SIZES.desktop })

  test('editing an exam’s coverage changes the plan', async ({ page }) => {
    test.slow() // two plans and four page changes
    await openPage(page, '/planner')
    await suggest(page, 'Next 2 weeks')
    await expect(reviewItems(page).filter({ hasText: 'CS315 midterm prep: Week 9: Functional Dependencies' })).toHaveCount(1)
    await reviewPanel(page).getByRole('button', { name: 'Discard suggestions' }).click()

    await navigateInApp(page, '/assignments?item=exam-cs315-mid')
    const details = page.getByRole('dialog', { name: 'Midterm Exam' })
    await expect(details.getByRole('definition').filter({ hasText: 'Weeks 1–11 (default)' })).toBeVisible()
    await details.getByRole('button', { name: 'Edit the weeks the midterm exam covers' }).click()
    await details.getByRole('combobox', { name: 'From week' }).selectOption('Week 10')
    await expect(details.getByRole('combobox', { name: 'To week' })).toHaveValue('11')
    await details.getByRole('combobox', { name: 'To week' }).selectOption('Week 11')
    await details.getByRole('button', { name: 'Save' }).click()
    await expect(details).toContainText('Weeks 10–11')
    await expect(details).not.toContainText('(default)')
    await page.keyboard.press('Escape')
    await expect(details).toBeHidden()

    await navigateInApp(page, '/planner')
    await suggest(page, 'Next 2 weeks')
    await expect(reviewItems(page).filter({ hasText: 'Week 9: Functional Dependencies' })).toHaveCount(0)
    await expect(reviewItems(page).filter({ hasText: 'covers weeks 10–11' }).first()).toBeVisible()
    await reviewPanel(page).getByRole('button', { name: 'Discard suggestions' }).click()

    await navigateInApp(page, '/assignments?item=exam-cs315-mid')
    await details.getByRole('button', { name: 'Edit the weeks the midterm exam covers' }).click()
    await details.getByRole('button', { name: 'Reset to default' }).click()
    await expect(details).toContainText('Weeks 1–11 (default)')
  })

  test('with the semester calendar, the vague finals period is planned too', async ({ page }) => {
    await importSampleCalendar(page)
    await navigateInApp(page, '/planner')
    await page.getByRole('button', { name: 'Plan for me' }).click()
    const dialog = page.getByRole('dialog', { name: 'Plan for me' })
    await dialog.getByRole('button', { name: 'Until exams' }).click()
    await expect(dialog.getByTestId('plan-summary')).toHaveText(/^7 exams, /)
    await expect(dialog).not.toContainText('have no date yet')
    await dialog.getByRole('button', { name: 'Suggest sessions' }).click()
    const finals = reviewPanel(page).getByRole('region', { name: 'CS301 final' })
    await expect(finals).toContainText(/Exams from ~\d+ \w{3}/)
    await expect(finals.getByRole('article').first()).toContainText(/Final exams start ~\d+ \w{3} \(dates TBA\); covers all weeks/)
    await expect(finals.getByRole('article').last()).toContainText('CS301 final: final review')
  })
})

test.describe('phone', () => {
  test.use({ viewport: SIZES.phone })

  test('the day agenda shows the day’s suggestions with Accept', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    const today = page.getByRole('heading', { level: 3, name: `${weekdayDayMonth(weekday(2))} · 2 sessions, 1 suggested` })
    await expect(today).toBeVisible()
    const agendaItem = page.getByRole('article', { name: WIRESHARK_LABEL }).first()
    await expect(agendaItem).toContainText(WIRESHARK_REASON)
    await agendaItem.getByRole('button', { name: /^Accept: / }).click()
    await expect(toast(page, `Added “${WIRESHARK}” to your plan.`)).toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: `${weekdayDayMonth(weekday(2))} · 3 sessions` })).toBeVisible()
    await expect(page.getByRole('button', { name: new RegExp(`^CS360: ${WIRESHARK}\\.`) })).toBeVisible()
  })
})

test.describe('layout while reviewing', () => {
  for (const theme of THEMES) {
    for (const size of ['desktop', 'laptop', 'phone'] as const) {
      test.describe(`${theme} ${size}`, () => {
        test.use({ theme, viewport: SIZES[size] })
        test('no sideways scrolling', async ({ page }) => {
          await openPage(page, '/planner')
          await suggest(page)
          await expect(reviewItems(page)).toHaveCount(13)
          expect(await hasHorizontalOverflow(page)).toBe(false)
          await page.getByRole('button', { name: 'Plan for me' }).click()
          expect(await hasHorizontalOverflow(page)).toBe(false)
        })
      })
    }
  }
})

test.describe('Overview: set up your semester', () => {
  const card = (page: Page) =>
    page.getByRole('main').locator('div').filter({ has: page.getByRole('heading', { name: 'Set up your semester' }) }).filter({ has: page.getByRole('list') }).last()
  const step = (page: Page, name: string) => card(page).getByRole('listitem').filter({ hasText: name })

  test('each step, done or not, and Plan for me from the checklist', async ({ page }) => {
    await openPage(page, '/')
    await expect(card(page)).toContainText('1 of 4 done')
    await expect(step(page, 'Semester calendar imported')).toContainText('(not done)')
    await expect(step(page, 'Semester calendar imported').getByRole('link', { name: 'Upload semester calendar' })).toHaveAttribute('href', '/calendar/import')
    await expect(step(page, 'Course materials added and estimated')).toContainText('(done)')
    await expect(step(page, 'Study preferences checked')).toContainText('(not done)')
    await expect(step(page, 'Plan my study sessions')).toContainText('(not done)')
    await expect(step(page, 'Study preferences checked').getByRole('link', { name: 'Review preferences' })).toHaveAttribute('href', '/settings#settings-study')

    // The import reloads the page (fresh mock data), so it comes first
    await importSampleCalendar(page)
    await navigateInApp(page, '/')
    await expect(card(page)).toContainText('2 of 4 done')
    await expect(step(page, 'Semester calendar imported')).toContainText('(done)')

    await step(page, 'Study preferences checked').getByRole('button', { name: 'Looks good' }).click()
    await expect(card(page)).toContainText('3 of 4 done')
    await expect(step(page, 'Study preferences checked')).toContainText('(done)')

    await step(page, 'Plan my study sessions').getByRole('link', { name: 'Plan for me' }).click()
    const dialog = page.getByRole('dialog', { name: 'Plan for me' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Suggest sessions' }).click()
    await reviewPanel(page).getByRole('button', { name: /^Accept: / }).first().click()
    await expect(toast(page, /^Added “.+” to your plan\./)).toBeVisible()
    await reviewPanel(page).getByRole('button', { name: 'Discard suggestions' }).click()

    // Every step done: the checklist goes away
    await navigateInApp(page, '/')
    await expect(page.getByRole('heading', { name: 'Set up your semester' })).toHaveCount(0)
  })

  test('saving the study preferences counts as checked; Hide removes the checklist', async ({ page }) => {
    await openPage(page, '/settings')
    const study = page.getByRole('region', { name: 'Study preferences' })
    await study.getByRole('spinbutton', { name: 'Daily study target (hours)' }).fill('4')
    await study.getByRole('button', { name: 'Save changes' }).click()
    await expect(toast(page, 'Saved your study preferences.')).toBeVisible()
    await navigateInApp(page, '/')
    await expect(step(page, 'Study preferences checked')).toContainText('(done)')

    await card(page).getByRole('button', { name: 'Hide' }).click()
    await expect(page.getByRole('heading', { name: 'Set up your semester' })).toHaveCount(0)
    await navigateInApp(page, '/planner')
    await navigateInApp(page, '/')
    await expect(page.getByRole('heading', { name: 'Set up your semester' })).toHaveCount(0)
  })
})
