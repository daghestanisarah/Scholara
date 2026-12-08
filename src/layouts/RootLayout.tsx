import { Outlet } from 'react-router-dom'
import { useTheme } from '@/hooks/useTheme'

/**
 * Top-level layout wrapping every route.
 * Intentionally minimal for now; app-wide concerns (providers, toasts)
 * belong here. The dashboard shell (sidebar/topbar) will be a separate,
 * nested layout so public pages like login can stay chrome-free.
 */
export default function RootLayout() {
  // Keeps the theme store subscribed on every page, so "System" follows OS changes live
  useTheme()

  return (
    <div className="min-h-screen">
      <Outlet />
    </div>
  )
}
