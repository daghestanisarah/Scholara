import { createBrowserRouter } from 'react-router-dom'
import AppLayout from '@/layouts/AppLayout'
import RootLayout from '@/layouts/RootLayout'
import AiAssistantPage from '@/pages/AiAssistantPage'
import AssignmentsPage from '@/pages/AssignmentsPage'
import CourseDetailPage from '@/pages/CourseDetailPage'
import CoursesPage from '@/pages/CoursesPage'
import HomePage from '@/pages/HomePage'
import NotFoundPage from '@/pages/NotFoundPage'
import NotificationsPage from '@/pages/NotificationsPage'
import SettingsPage from '@/pages/SettingsPage'
import StudyMaterialsPage from '@/pages/StudyMaterialsPage'
import StudyPlannerPage from '@/pages/StudyPlannerPage'
import { ROUTES } from './paths'

/**
 * Application route tree.
 * RootLayout → AppLayout (sidebar + top bar) → pages.
 * Pages that must NOT show the app shell (e.g. a future /login) go directly
 * under RootLayout, next to the AppLayout entry.
 */
export const router = createBrowserRouter([
  {
    path: ROUTES.OVERVIEW,
    element: <RootLayout />,
    errorElement: <NotFoundPage />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: ROUTES.COURSES, element: <CoursesPage /> },
          { path: ROUTES.COURSE_DETAIL, element: <CourseDetailPage /> },
          { path: ROUTES.PLANNER, element: <StudyPlannerPage /> },
          { path: ROUTES.ASSIGNMENTS, element: <AssignmentsPage /> },
          { path: ROUTES.ASSISTANT, element: <AiAssistantPage /> },
          { path: ROUTES.MATERIALS, element: <StudyMaterialsPage /> },
          { path: ROUTES.NOTIFICATIONS, element: <NotificationsPage /> },
          { path: ROUTES.SETTINGS, element: <SettingsPage /> },
        ],
      },
    ],
  },
])
