import { createBrowserRouter } from 'react-router-dom'
import { RedirectIfSignedIn } from '@/features/auth/RedirectIfSignedIn'
import { RequireAuth } from '@/features/auth/RequireAuth'
import AppLayout from '@/layouts/AppLayout'
import RootLayout from '@/layouts/RootLayout'
import AiAssistantPage from '@/pages/AiAssistantPage'
import AssignmentsPage from '@/pages/AssignmentsPage'
import CourseDetailPage from '@/pages/CourseDetailPage'
import CoursesPage from '@/pages/CoursesPage'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage'
import HomePage from '@/pages/HomePage'
import LoginPage from '@/pages/LoginPage'
import NotFoundPage from '@/pages/NotFoundPage'
import SettingsPage from '@/pages/SettingsPage'
import SignupPage from '@/pages/SignupPage'
import StudyMaterialsPage from '@/pages/StudyMaterialsPage'
import StudyPlannerPage from '@/pages/StudyPlannerPage'
import { ROUTES } from './paths'

/**
 * Application route tree.
 * RootLayout → RequireAuth + AppLayout (sidebar + top bar) → pages: signed out → /login?redirect=… (D-031).
 * RootLayout → RedirectIfSignedIn → sign-in pages (no app shell): signed in → the redirect page or Overview.
 * Unknown URLs show NotFoundPage (the error element) whether signed in or not.
 */
export const router = createBrowserRouter([
  {
    path: ROUTES.OVERVIEW,
    element: <RootLayout />,
    errorElement: <NotFoundPage />,
    children: [
      {
        element: (
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        ),
        children: [
          { index: true, element: <HomePage /> },
          { path: ROUTES.COURSES, element: <CoursesPage /> },
          { path: ROUTES.COURSE_DETAIL, element: <CourseDetailPage /> },
          { path: ROUTES.PLANNER, element: <StudyPlannerPage /> },
          { path: ROUTES.ASSIGNMENTS, element: <AssignmentsPage /> },
          { path: ROUTES.ASSISTANT, element: <AiAssistantPage /> },
          { path: ROUTES.MATERIALS, element: <StudyMaterialsPage /> },
          { path: ROUTES.SETTINGS, element: <SettingsPage /> },
        ],
      },
      {
        element: <RedirectIfSignedIn />,
        children: [
          { path: ROUTES.LOGIN, element: <LoginPage /> },
          { path: ROUTES.SIGNUP, element: <SignupPage /> },
          { path: ROUTES.FORGOT_PASSWORD, element: <ForgotPasswordPage /> },
        ],
      },
    ],
  },
])
