import { createBrowserRouter, Outlet } from 'react-router-dom'
import { RedirectIfSignedIn } from '@/features/auth/RedirectIfSignedIn'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { PageLoading } from '@/components/layout/PageLoading'
import AppLayout from '@/layouts/AppLayout'
import RootLayout from '@/layouts/RootLayout'
import ErrorPage from '@/pages/ErrorPage'
import HomePage from '@/pages/HomePage'
import { lazyPage } from './lazyPages'
import { ROUTES } from './paths'

/**
 * Application route tree.
 * RootLayout → RequireAuth + AppLayout (sidebar + top bar) → pages: signed out → /login?redirect=… (D-031).
 * RootLayout → RedirectIfSignedIn → sign-in pages (no app shell): signed in → the redirect page or Overview.
 * RootLayout → /reset-password: outside both guards, because a reset link signs the student in (D-058).
 * Unknown URLs show NotFoundPage (through ErrorPage, the root's error element) whether signed in or not.
 * Errors inside a page are caught by its page slot, so the app shell stays (D-065); the root's error
 * element is the fallback for errors in the layouts and guards.
 *
 * Code splitting (D-035): pages other than the Overview load on demand (`lazy`, see lazyPages.ts).
 * During in-app navigation the current page stays until the next one has loaded (no spinner).
 * On a cold load of a lazy page, the pathless "page slot" routes below render a blank content
 * area (`PageLoading`) inside the app shell, so the sidebar and top bar don't jump.
 */
export const router = createBrowserRouter([
  {
    path: ROUTES.OVERVIEW,
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    children: [
      {
        element: (
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        ),
        children: [
          {
            // Page slot: blank content area while a lazy page loads on a cold start
            element: <Outlet />,
            errorElement: <ErrorPage inShell />,
            hydrateFallbackElement: <PageLoading />,
            children: [
              { index: true, element: <HomePage /> },
              { path: ROUTES.COURSES, lazy: lazyPage(ROUTES.COURSES) },
              { path: ROUTES.COURSE_DETAIL, lazy: lazyPage(ROUTES.COURSE_DETAIL) },
              { path: ROUTES.PLANNER, lazy: lazyPage(ROUTES.PLANNER) },
              { path: ROUTES.CALENDAR, lazy: lazyPage(ROUTES.CALENDAR) },
              { path: ROUTES.CALENDAR_IMPORT, lazy: lazyPage(ROUTES.CALENDAR_IMPORT) },
              { path: ROUTES.CALENDAR_DATES, lazy: lazyPage(ROUTES.CALENDAR_DATES) },
              { path: ROUTES.ASSIGNMENTS, lazy: lazyPage(ROUTES.ASSIGNMENTS) },
              { path: ROUTES.ASSISTANT, lazy: lazyPage(ROUTES.ASSISTANT) },
              { path: ROUTES.MATERIALS, lazy: lazyPage(ROUTES.MATERIALS) },
              { path: ROUTES.SETTINGS, lazy: lazyPage(ROUTES.SETTINGS) },
            ],
          },
        ],
      },
      {
        element: <RedirectIfSignedIn />,
        children: [
          {
            element: <Outlet />,
            errorElement: <ErrorPage />,
            hydrateFallbackElement: <PageLoading />,
            children: [
              { path: ROUTES.LOGIN, lazy: lazyPage(ROUTES.LOGIN) },
              { path: ROUTES.SIGNUP, lazy: lazyPage(ROUTES.SIGNUP) },
              { path: ROUTES.FORGOT_PASSWORD, lazy: lazyPage(ROUTES.FORGOT_PASSWORD) },
            ],
          },
        ],
      },
      {
        element: <Outlet />,
        errorElement: <ErrorPage />,
        hydrateFallbackElement: <PageLoading />,
        children: [{ path: ROUTES.RESET_PASSWORD, lazy: lazyPage(ROUTES.RESET_PASSWORD) }],
      },
    ],
  },
])
