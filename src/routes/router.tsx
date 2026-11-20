import { createBrowserRouter } from 'react-router-dom'
import RootLayout from '@/layouts/RootLayout'
import HomePage from '@/pages/HomePage'
import NotFoundPage from '@/pages/NotFoundPage'
import { ROUTES } from './paths'

/**
 * Application route tree.
 * New pages are added as children of RootLayout (or of a nested layout,
 * e.g. an AppLayout with the sidebar once the dashboard is built).
 */
export const router = createBrowserRouter([
  {
    path: ROUTES.HOME,
    element: <RootLayout />,
    errorElement: <NotFoundPage />,
    children: [{ index: true, element: <HomePage /> }],
  },
])
