import { Outlet } from 'react-router-dom'

/**
 * Top-level layout wrapping every route.
 * Intentionally minimal for now; app-wide concerns (providers, toasts)
 * belong here. The dashboard shell (sidebar/topbar) will be a separate,
 * nested layout so public pages like login can stay chrome-free.
 */
export default function RootLayout() {
  return (
    <div className="min-h-screen">
      <Outlet />
    </div>
  )
}
