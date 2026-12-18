/**
 * "Plan for me" (phase 3, D-043–D-047): summary, ghost blocks and review list, Accept / Skip /
 * Accept all with Undo, re-run, the shortfall summary and its fixes, exam coverage, the calendar's
 * finals period, the phone agenda, the leave warning, layout, and the Overview's setup checklist.
 * The plan is deterministic and the mock data is relative to the frozen now, so the numbers are stable
 * (the same plan the unit test `studyPlanMock.test.ts` pins).
 */
import { shortDay, weekday, weekdayDayMonth } from '../dates'
import { asksBeforeClosing, SIZES, THEMES, hasHorizontalOverflow, navigateInApp, openPage, toast } from './support/app'
import { importSampleCalendar } from './support/calendar'
import { expect, test, type Page } from './support/fixtures'

const WIRESHARK = 'Wireshark Lab: TCP Handshake Analysis'
/** Today (Wednesday) 17:00–18:00: the hour the lab still needs, before its readiness deadline. */
const WIRESHARK_LABEL = `Suggested: CS360 ${WIRESHARK}, ${weekdayDayMonth(weekday(2))} 17:00 to 18:00`
const WIRESHARK_REASON = `Due ${shortDay(weekday(3))}, 23:59; about 1 h left; aiming to finish a day early`

const reviewPanel = (page: Page) => page.getByRole('complementary').filter({ has: page.getByRole('heading', { name: 'Suggested by Scholara' }) })
const reviewItems = (page: Page) => reviewPanel(page).getByRole('article')
const ghostBlocks = (page: Page) => page.getByRole('main').getByRole('button', { name: /^Suggested: / })
const shortfallSummary = (page: Page) => reviewPanel(page).getByRole('region', { name: 'Not enough time' })
/** The light mock week against a 4 h target: this week fits 10 sessions, 2 items still short (D-045). */
const WEEK_COUNT = 10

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
    await expect(dialog.getByTestId('plan-summary')).toHaveText('5 assignments, about 16.5 h')
    await expect(dialog).toContainText('2 items need more time than fits (about 5.5 h).')
    await expect(dialog).toContainText('CS301 and CS315 finals have no date yet: import your semester calendar to plan for them.')
    await dialog.getByRole('button', { name: 'Next 2 weeks' }).click()
    await expect(dialog.getByTestId('plan-summary')).toHaveText('4 exams, 7 assignments, 2 projects, about 55.5 h')
    await dialog.getByRole('button', { name: 'This week' }).click()
    await dialog.getByRole('button', { name: 'Suggest sessions' }).click()

    await expect(page.getByRole('heading', { name: 'Suggested by Scholara' })).toBeFocused()
    await expect(reviewPanel(page)).toContainText(`This week · ${WEEK_COUNT} sessions`)
    await expect(reviewItems(page)).toHaveCount(WEEK_COUNT)
    // Every suggestion is inside the visible 07:00–22:00 (study times run 08–22, D-047)
    await expect(page.getByRole('main')).not.toContainText('outside the visible hours')
    await expect(ghostBlocks(page)).toHaveCount(WEEK_COUNT)
    // "Suggested" is in the name, not the visible text: the course code comes first
    await expect(ghostBlocks(page).first()).toHaveAccessibleName(WIRESHARK_LABEL)
    await expect(ghostBlocks(page).first()).toHaveAttribute('title', WIRESHARK_LABEL)
    await expect(ghostBlocks(page).first()).toContainText(/^CS360Wireshark Lab/)
    await expect(ghostBlocks(page).first()).not.toContainText('Suggested')

    const item = reviewItems(page).filter({ hasText: WIRESHARK })
    await expect(item).toContainText(WIRESHARK_REASON)
    // A ghost block leads to its item in the list
    await ghostBlocks(page).first().click()
    await expect(page.getByRole('article', { name: WIRESHARK_LABEL }).last()).toBeFocused()
  })

  test('one calm summary of what doesn’t fit, with details on request', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    const summary = shortfallSummary(page)
    await expect(summary).toHaveCount(1)
    await expect(summary).toContainText('2 items need more time than fits (about 5.5 h). Scholara can use more of your free time.')
    // Only fixes that help, with how much; every day is a study day
    await expect(summary.getByRole('button', { name: 'Allow longer days (up to 6 h)' })).toBeVisible()
    await expect(summary).toContainText('This covers about 3 h')
    await expect(summary.getByRole('button', { name: 'Also use afternoons' })).toBeVisible()
    await expect(summary).toContainText('This covers about 45 min')
    await expect(summary).not.toContainText(/Add a study day|Also study on/)
    await expect(summary.getByRole('link', { name: 'Change study preferences' })).toHaveAttribute('href', '/settings#settings-study')
    // Neutral: no amber anywhere until the details are opened
    await expect(summary.locator('.bg-warning-soft:visible, .text-warning:visible')).toHaveCount(0)

    const toggle = summary.getByRole('button', { name: 'Show details' })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    const lines = summary.getByRole('listitem').filter({ hasText: / short/ })
    await expect(lines.first()).toBeHidden()
    await toggle.click()
    await expect(summary.getByRole('button', { name: 'Hide details' })).toHaveAttribute('aria-expanded', 'true')
    await expect(lines).toHaveCount(2)
    await expect(lines.nth(0)).toHaveText('MATH250 Homework 7: Eigenvalues and Eigenvectors: about 2.5 h short')
    await expect(lines.nth(1)).toHaveText('CS340 UML Class and Sequence Diagrams: about 3 h short')
    // Amber only on lines due within 2 days (unit-tested urgency); neither is, so both stay muted
    await expect(lines.nth(0)).toHaveClass(/text-ink-muted/)
    await expect(lines.nth(1)).toHaveClass(/text-ink-muted/)
  })

  test('a fix plans again for this plan only: longer days, then afternoons', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    const summary = shortfallSummary(page)
    await expect(reviewPanel(page).getByText('Longer day', { exact: true })).toHaveCount(0)

    await summary.getByRole('button', { name: 'Allow longer days (up to 6 h)' }).click()
    await expect(page.getByRole('heading', { name: 'Suggested by Scholara' })).toBeFocused()
    await expect(reviewItems(page)).toHaveCount(17)
    await expect(reviewPanel(page)).toContainText('This plan allows longer days. Not saved to Settings.')
    await expect(summary).toContainText('1 item needs more time than fits (about 2.5 h).')
    await expect(reviewPanel(page).getByText('Longer day', { exact: true })).toHaveCount(11)
    // With longer days, the afternoons cover the rest
    await expect(summary).toContainText('This covers about 2.5 h')
    await summary.getByRole('button', { name: 'Also use afternoons' }).click()
    await expect(reviewItems(page)).toHaveCount(19)
    await expect(reviewPanel(page)).toContainText('This plan also uses afternoons, with longer days. Not saved to Settings.')
    // Everything fits: the summary of what doesn't fit goes away
    await expect(summary).toHaveCount(0)
    await expect(ghostBlocks(page)).toHaveCount(19)
    await expect(page.getByRole('main')).not.toContainText('outside the visible hours')

    // Not saved: running Plan for me again starts from the preferences
    await suggest(page)
    await expect(reviewItems(page)).toHaveCount(WEEK_COUNT)
    await expect(reviewPanel(page)).not.toContainText('Not saved to Settings')
  })

  test('the outside-the-visible-hours notice is neutral', async ({ page }) => {
    await openPage(page, '/planner')
    await page.getByRole('combobox', { name: 'Show from' }).selectOption('19')
    const notice = page.getByRole('status').filter({ hasText: 'outside the visible hours' })
    await expect(notice).toBeVisible()
    await expect(notice).toHaveClass(/bg-canvas/)
    await expect(notice).not.toHaveClass(/warning/)
  })

  test('accept, skip, and undo; the reason stays on the session', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    await reviewPanel(page).getByRole('button', { name: `Accept: ${WIRESHARK_LABEL}` }).click()
    await expect(toast(page, `Added “${WIRESHARK}” to your plan.`)).toBeVisible()
    await expect(reviewItems(page)).toHaveCount(WEEK_COUNT - 1)
    const accepted = page.getByRole('button', { name: new RegExp(`^CS360: ${WIRESHARK}\\.`) })
    await expect(accepted).toBeVisible()

    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(toast(page, 'Change undone.')).toBeVisible()
    await expect(accepted).toHaveCount(0)
    await expect(reviewItems(page)).toHaveCount(WEEK_COUNT)

    await reviewPanel(page).getByRole('button', { name: `Skip: ${WIRESHARK_LABEL}` }).click()
    await expect(reviewItems(page)).toHaveCount(WEEK_COUNT - 1)
    await expect(reviewItems(page).filter({ hasText: WIRESHARK })).toHaveCount(0)

    // Accept another one and open it: "Suggested by Scholara: <reason>"
    const first = reviewItems(page).first()
    const title = (await first.getByRole('paragraph').nth(1).textContent()) ?? ''
    await first.getByRole('button', { name: /^Accept: / }).click()
    await expect(toast(page, `Added “${title}” to your plan.`)).toBeVisible()
    await page.getByRole('button', { name: new RegExp(`: ${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.`) }).click()
    const details = page.getByRole('dialog', { name: title })
    await expect(details).toContainText(/Suggested by Scholara: Due .+; about .+ left; aiming to finish/)
  })

  test('accept all, then undo', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    await reviewPanel(page).getByRole('button', { name: 'Accept all' }).click()
    await expect(toast(page, `Added ${WEEK_COUNT} sessions to your plan.`)).toBeVisible()
    await expect(reviewPanel(page)).toContainText('All suggestions reviewed')
    await expect(ghostBlocks(page)).toHaveCount(0)
    // The week's 10 sessions + the 10 accepted
    await expect(page.getByRole('main').getByRole('button', { name: /^CS\d+: |^MATH250: / })).toHaveCount(20)

    await toast(page, `Added ${WEEK_COUNT} sessions to your plan.`).getByRole('button', { name: 'Undo' }).click()
    await expect(toast(page, 'Change undone.')).toBeVisible()
    await expect(reviewItems(page)).toHaveCount(WEEK_COUNT)
    await expect(page.getByRole('main').getByRole('button', { name: /^CS\d+: |^MATH250: / })).toHaveCount(10)
  })

  test('running it again keeps accepted sessions and replaces the rest', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    await reviewPanel(page).getByRole('button', { name: `Accept: ${WIRESHARK_LABEL}` }).click()
    await expect(toast(page, `Added “${WIRESHARK}” to your plan.`)).toBeVisible()
    await reviewPanel(page).getByRole('button', { name: /^Skip: / }).first().click()
    await expect(reviewItems(page)).toHaveCount(WEEK_COUNT - 2)

    await page.getByRole('button', { name: 'Plan for me' }).click()
    await expect(page.getByRole('dialog', { name: 'Plan for me' })).toContainText('Sessions you accepted stay')
    await page.getByRole('dialog', { name: 'Plan for me' }).getByRole('button', { name: 'Suggest sessions' }).click()
    // The skipped one is back; the accepted one is a session, not suggested again
    await expect(reviewItems(page)).toHaveCount(WEEK_COUNT - 1)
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
    await expect(warning).toContainText(`The ${WEEK_COUNT} suggestions you haven’t accepted will be lost.`)
    await warning.getByRole('button', { name: 'Stay on this page' }).click()
    await expect(page).toHaveURL(/\/planner$/)
    await expect(reviewItems(page)).toHaveCount(WEEK_COUNT)

    await nav.getByRole('link', { name: 'Assignments' }).click()
    await warning.getByRole('button', { name: 'Leave' }).click()
    await expect(page).toHaveURL(/\/assignments$/)
  })

  test('closing the tab during the review asks first', async ({ page }) => {
    await openPage(page, '/planner')
    await suggest(page)
    expect(await asksBeforeClosing(page)).toBe(true)
  })
})

test.describe('inputs', () => {
  test.use({ viewport: SIZES.desktop })

  test('editing an exam’s coverage changes the plan', async ({ page }) => {
    test.slow() // two plans and four page changes
    await openPage(page, '/planner')
    await suggest(page, 'Next 2 weeks')
    await expect(reviewItems(page).filter({ hasText: 'CS315 midterm prep: Week 9: Functional Dependencies' }).first()).toBeVisible()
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
    // TEMPORARY (CI diagnosis): the saved dates, shown if the count below is wrong
    await page.getByRole('button', { name: 'List' }).click().catch(() => {})
    const saved = (await page.getByRole('main').innerText()).replace(/\s+/g, ' ').slice(0, 1800)
    await navigateInApp(page, '/planner')
    await page.getByRole('button', { name: 'Plan for me' }).click()
    const dialog = page.getByRole('dialog', { name: 'Plan for me' })
    await dialog.getByRole('button', { name: 'Until exams' }).click()
    // First: if a final is still undated, this message shows the whole dialog
    await expect(dialog).not.toContainText('have no date yet')
    await expect(dialog.getByTestId('plan-summary'), saved).toHaveText(/^7 exams, /)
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
    const today = page.getByRole('heading', { level: 3, name: `${weekdayDayMonth(weekday(2))} · 1 session, 2 suggested` })
    await expect(today).toBeVisible()
    const agendaItem = page.getByRole('article', { name: WIRESHARK_LABEL }).first()
    await expect(agendaItem).toContainText(WIRESHARK_REASON)
    await agendaItem.getByRole('button', { name: /^Accept: / }).click()
    await expect(toast(page, `Added “${WIRESHARK}” to your plan.`)).toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: `${weekdayDayMonth(weekday(2))} · 2 sessions, 1 suggested` })).toBeVisible()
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
          await expect(reviewItems(page)).toHaveCount(WEEK_COUNT)
          await shortfallSummary(page).getByRole('button', { name: 'Show details' }).click()
          expect(await hasHorizontalOverflow(page)).toBe(false)
          await page.getByRole('button', { name: 'Plan for me' }).click()
          expect(await hasHorizontalOverflow(page)).toBe(false)
        })
      })
    }
  }
})

test.describe('ghost blocks are readable', () => {
  for (const width of [1188, 1265, 1440]) {
    test.describe(`${width}px`, () => {
      test.use({ viewport: { width, height: 800 } })
      test('the course code is never cut short and the title follows it', async ({ page }) => {
        await openPage(page, '/planner')
        await suggest(page)
        // Longer days + afternoons: 19 blocks, some of them short
        await shortfallSummary(page).getByRole('button', { name: 'Allow longer days (up to 6 h)' }).click()
        await shortfallSummary(page).getByRole('button', { name: 'Also use afternoons' }).click()
        await expect(ghostBlocks(page)).toHaveCount(19)
        const blocks = await ghostBlocks(page).evaluateAll((buttons) =>
          buttons.map((button) => {
            const code = button.querySelector<HTMLElement>('.font-semibold')
            return {
              name: button.getAttribute('aria-label') ?? '',
              code: code?.textContent ?? '',
              clipped: code ? code.scrollWidth > code.clientWidth : true,
              text: (button as HTMLElement).innerText,
            }
          }),
        )
        for (const block of blocks) {
          expect(block.name).toMatch(new RegExp(`^Suggested: ${block.code} `))
          expect(block.clipped).toBe(false)
          expect(block.text.startsWith(block.code)).toBe(true)
          expect(block.text).not.toContain('Suggested')
        }
      })
    })
  }
})

test.describe('Overview: set up your semester', () => {
  const card = (page: Page) =>
    page.getByRole('main').locator('div').filter({ has: page.getByRole('heading', { name: 'Set up your semester' }) }).filter({ has: page.getByRole('list') }).last()
  const step = (page: Page, name: string) => card(page).getByRole('listitem').filter({ hasText: name })

  test('each step, done or not, and Plan for me from the checklist', async ({ page }) => {
    test.slow() // a calendar import (reload), a plan and five page changes: about 30 s
    await openPage(page, '/')
    await expect(card(page)).toContainText('2 of 5 done')
    await expect(step(page, 'Add your courses')).toContainText('(done)')
    await expect(step(page, 'Semester calendar imported')).toContainText('(not done)')
    await expect(step(page, 'Semester calendar imported').getByRole('link', { name: 'Upload semester calendar' })).toHaveAttribute('href', '/calendar/import')
    await expect(step(page, 'Course materials added and estimated')).toContainText('(done)')
    await expect(step(page, 'Study preferences checked')).toContainText('(not done)')
    await expect(step(page, 'Plan my study sessions')).toContainText('(not done)')
    await expect(step(page, 'Study preferences checked').getByRole('link', { name: 'Review preferences' })).toHaveAttribute('href', '/settings#settings-study')

    // The import reloads the page (fresh mock data), so it comes first
    await importSampleCalendar(page)
    await navigateInApp(page, '/')
    await expect(card(page)).toContainText('3 of 5 done')
    await expect(step(page, 'Semester calendar imported')).toContainText('(done)')

    await step(page, 'Study preferences checked').getByRole('button', { name: 'Looks good' }).click()
    await expect(card(page)).toContainText('4 of 5 done')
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
    await study.getByRole('spinbutton', { name: 'Daily study target (hours)' }).fill('5')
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
