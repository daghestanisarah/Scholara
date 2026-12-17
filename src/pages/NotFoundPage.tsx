import { Link } from 'react-router-dom'
import { ROUTES } from '@/routes/paths'

/** Shown for unknown URLs (by ErrorPage, which shows every other error itself). */
export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-sm font-medium text-primary-600">404</p>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link to={ROUTES.OVERVIEW} className="text-sm font-medium text-primary-600 hover:text-primary-700">
        Back to home
      </Link>
    </main>
  )
}
