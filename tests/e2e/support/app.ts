/** Helpers shared by the e2e specs: open a page, wait for it, sizes and layout checks. */
import { expect, type Locator, type Page } from '@playwright/test'

/** The four sizes every layout is checked at. */
export const SIZES = {
  desktop: { width: 1440, height: 900 },
  laptop: { width: 1188, height: 593 },
  tablet: { width: 1024, height: 768 },
  phone: { width: 375, height: 812 },
} as const
export type SizeName = keyof typeof SIZES

export const THEMES = ['light', 'dark'] as const

/** Every page of the app shell, with its main heading. */
export const APP_ROUTES = [
  { path: '/', heading: /Good morning/ },
  { path: '/courses', heading: 'My Courses' },
  { path: '/courses/course-cs301', heading: /Algorithms/ },
  { path: '/planner', heading: 'Study Planner' },
  { path: '/calendar', heading: 'Semester calendar' },
  { path: '/calendar/import', heading: /calendar/i },
  { path: '/calendar/dates', heading: 'Enter your semester dates' },
  { path: '/assignments', heading: 'Assignments' },
  { path: '/assistant', heading: 'AI Assistant' },
  { path: '/materials', heading: 'Study Materials' },
  { path: '/settings', heading: 'Settings' },
  { path: '/no-such-page', heading: 'Page not found' },
] as const

/** The main heading of the page (the shell's <main>, or the sign-in card). */
export function pageHeading(page: Page): Locator {
  return page.getByRole('heading', { level: 1 })
}

/**
 * Waits until the page's data has loaded: a heading, no page skeleton (they all have aria-busy="true")
 * and no "Loading page…" status (a route's code still loading).
 */
export async function waitForPage(page: Page): Promise<void> {
  await expect(pageHeading(page).first()).toBeVisible()
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  await expect(page.getByText('Loading page…')).toHaveCount(0)
}

/**
 * Opens a path (a fresh load) and waits for it. Under parallel load Chrome sometimes reports
 * `net::ERR_ABORTED` for a `page.goto` that starts while the previous page is still busy (a runner
 * race, not something a student can do); that one error is retried once.
 */
export async function openPage(page: Page, path: string): Promise<void> {
  try {
    await page.goto(path)
  } catch (error) {
    if (!String(error).includes('net::ERR_ABORTED')) throw error
    await page.goto(path)
  }
  await waitForPage(page)
}

/**
 * In-app navigation (keeps the in-memory mock data, unlike `page.goto`): clicks the sidebar link when
 * there is one, otherwise pushes a router-style history entry (with React Router's `idx`, so the
 * Settings unsaved-changes blocker treats it as one of its own entries).
 * `expectPath`: the URL to wait for when the page cleans its own URL right away (e.g. an unknown
 * `?event=` id removed with `replace`); waiting for `path` itself could miss it.
 */
export async function navigateInApp(page: Page, path: string, expectPath = path): Promise<void> {
  const link = page.getByRole('navigation', { name: 'Main' }).locator(`a[href="${path}"]`)
  if ((await link.count()) > 0 && (await link.first().isVisible())) {
    await link.first().click()
  } else {
    await page.evaluate((to) => {
      const idx = ((history.state as { idx?: number } | null)?.idx ?? 0) + 1
      history.pushState({ usr: null, key: Math.random().toString(36).slice(2, 10), idx }, '', to)
      dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
    }, path)
  }
  await expect(page).toHaveURL((url) => `${url.pathname}${url.search}${url.hash}` === expectPath)
  await waitForPage(page)
}

/** The page scrolls sideways (something is wider than the window). */
export async function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
}

/**
 * The outermost elements that reach past the right edge of the page (tag, classes, width), for the
 * message of a failed `hasHorizontalOverflow` check, so a failure in CI (Linux) says what overflowed.
 */
export async function overflowingElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const edge = document.documentElement.clientWidth + 1
    return [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((element) => element.getBoundingClientRect().right > edge && element.getClientRects().length > 0)
      .filter((element) => !element.parentElement || element.parentElement.getBoundingClientRect().right <= edge)
      .slice(0, 5)
      .map((element) => {
        const { width, right } = element.getBoundingClientRect()
        return `<${element.tagName.toLowerCase()} class="${element.className}"> ${Math.round(width)}px wide, right edge ${Math.round(right)} > ${edge - 1}`
      })
  })
}

/** The toast (status for success, alert otherwise) with this text. */
export function toast(page: Page, text: string | RegExp): Locator {
  return page.getByRole('status').or(page.getByRole('alert')).filter({ hasText: text })
}

/** Path + search + hash of the current URL. */
export function currentPath(page: Page): string {
  const url = new URL(page.url())
  return `${url.pathname}${url.search}${url.hash}`
}

/**
 * Whether the page would make the browser ask before a reload or closing the tab (`beforeunload`).
 * Asks the page's listeners directly: the browser's real question slows the end of a test down.
 */
export async function asksBeforeClosing(page: Page): Promise<boolean> {
  return page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
}
