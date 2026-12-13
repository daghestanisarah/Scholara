/** The semester calendar starts empty; these helpers import the sample one through the PDF demo (D-037). */
import { fileURLToPath } from 'node:url'
import { expect, type Page } from '@playwright/test'
import { openPage, toast, waitForPage } from './app'

/** Test files for the import (PDF demo, .ics, a text file, a renamed file). */
export function calendarFile(name: 'calendar.pdf' | 'fall.ics' | 'notes.txt' | 'renamed.pdf'): string {
  return fileURLToPath(new URL(`../files/${name}`, import.meta.url))
}

/** Dates in the sample calendar. */
export const SAMPLE_DATE_COUNT = 11

/** Chooses a file in the import's step 1. */
export async function chooseCalendarFile(page: Page, name: Parameters<typeof calendarFile>[0]): Promise<void> {
  await page.locator('input[type=file]').setInputFiles(calendarFile(name))
  await expect(page.getByRole('main')).toContainText(name)
}

/**
 * Imports and saves the sample calendar (PDF demo), ending on the Semester calendar page.
 * The data lives in memory: continue with in-app navigation (`navigateInApp`), not `page.goto`.
 */
export async function importSampleCalendar(page: Page): Promise<void> {
  await openPage(page, '/calendar/import')
  await chooseCalendarFile(page, 'calendar.pdf')
  await page.getByRole('button', { name: 'Find important dates' }).click()
  await page.getByRole('button', { name: `Save calendar (${SAMPLE_DATE_COUNT})` }).click()
  await expect(page).toHaveURL(/\/calendar$/)
  await expect(toast(page, `Saved ${SAMPLE_DATE_COUNT} dates to your semester calendar.`)).toBeVisible()
  await waitForPage(page)
}
