import type { ComponentType } from 'react'
import { matchPath } from 'react-router-dom'
import { hasUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { isLoadFailure, markPageLoaded, PageLoadError } from '@/lib/pageRecovery'
import { ROUTES } from './paths'

/**
 * Route-level code splitting (D-035): every page except the Overview is its own chunk, loaded
 * through React Router's `lazy` route property the first time it is needed. The same import
 * functions preload a page when its sidebar link or a search result is hovered or focused, so the
 * chunk is usually there before the click. (Calling `import()` twice reuses the same request.)
 *
 * The Overview stays in the main chunk: every sign-in lands there, so the most common cold load
 * paints without waiting for a second request.
 */
type PageModule = { default: ComponentType }

const PAGE_IMPORTS = {
  [ROUTES.COURSES]: () => import('@/pages/CoursesPage'),
  [ROUTES.COURSE_DETAIL]: () => import('@/pages/CourseDetailPage'),
  [ROUTES.PLANNER]: () => import('@/pages/StudyPlannerPage'),
  [ROUTES.CALENDAR]: () => import('@/pages/SemesterCalendarPage'),
  [ROUTES.CALENDAR_IMPORT]: () => import('@/pages/CalendarImportPage'),
  [ROUTES.CALENDAR_DATES]: () => import('@/pages/SemesterDatesPage'),
  [ROUTES.ASSIGNMENTS]: () => import('@/pages/AssignmentsPage'),
  [ROUTES.ASSISTANT]: () => import('@/pages/AiAssistantPage'),
  [ROUTES.MATERIALS]: () => import('@/pages/StudyMaterialsPage'),
  [ROUTES.SETTINGS]: () => import('@/pages/SettingsPage'),
  [ROUTES.LOGIN]: () => import('@/pages/LoginPage'),
  [ROUTES.SIGNUP]: () => import('@/pages/SignupPage'),
  [ROUTES.FORGOT_PASSWORD]: () => import('@/pages/ForgotPasswordPage'),
  [ROUTES.RESET_PASSWORD]: () => import('@/pages/ResetPasswordPage'),
} satisfies Record<string, () => Promise<PageModule>>

export type LazyPagePath = keyof typeof PAGE_IMPORTS

/** The last file Vite couldn't load. */
let lastLoadFailure: unknown

/**
 * Takes over Vite's event for a file that couldn't be loaded (D-065). It also fires for a page that is
 * only being preloaded (a hovered link), so it never reloads: `lazyPage` reacts when the page is opened.
 * Called once by `main.tsx`.
 */
export function watchPageLoads(): void {
  window.addEventListener('vite:preloadError', (event) => {
    // A missing stylesheet keeps its error: otherwise the page would open without its styles
    if (!isLoadFailure(event.payload) || /CSS/.test(event.payload.message)) return
    lastLoadFailure = event.payload
    event.preventDefault()
  })
}

/**
 * The route's `lazy` property: loads the page's chunk and hands React Router its component. A file that
 * can't be loaded becomes a `PageLoadError`, which `ErrorPage` tries to recover from.
 */
export function lazyPage(path: LazyPagePath) {
  return async () => {
    let page: PageModule | undefined
    try {
      page = await PAGE_IMPORTS[path]()
    } catch (error) {
      // Anything else is a crash in the page's own code
      throw isLoadFailure(error) ? new PageLoadError(error, hasUnsavedChanges()) : error
    }
    // After `preventDefault()` above, Vite returns nothing instead of the error
    if (!page) throw new PageLoadError(lastLoadFailure, hasUnsavedChanges())
    markPageLoaded()
    return { Component: page.default }
  }
}

/**
 * Starts loading the chunk of the page `to` opens (a path, optionally with `?query` or `#hash`).
 * Does nothing for the Overview (already loaded) or unknown paths. A failed preload is ignored:
 * the real navigation tries again and shows the error page if it still fails.
 */
export function preloadPage(to: string): void {
  const pathname = to.split(/[?#]/)[0]
  for (const pattern of Object.keys(PAGE_IMPORTS) as LazyPagePath[]) {
    if (matchPath(pattern, pathname)) {
      PAGE_IMPORTS[pattern]().catch(() => {})
      return
    }
  }
}
