import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { useActiveNavItem } from '@/hooks/useActiveNavItem'
import { useCurrentStudent } from '@/hooks/useCurrentStudent'
import { getTimeZone, subscribeTimeZone } from '@/lib/timeZone'
import { getWeekStart, subscribeWeekStart } from '@/lib/weekStart'
import { ROUTES } from '@/routes/paths'

/** Matches Tailwind's `lg` breakpoint, where the sidebar becomes permanent. */
const DESKTOP_QUERY = '(min-width: 1024px)'

/**
 * Application shell for all signed-in pages: sidebar + top bar + content area.
 * Pages render inside <main> via <Outlet /> and should start with <PageHeader />.
 */
export default function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const student = useCurrentStudent()
  const activeItem = useActiveNavItem()
  const timeZone = useSyncExternalStore(subscribeTimeZone, getTimeZone)
  const weekStart = useSyncExternalStore(subscribeWeekStart, getWeekStart)
  const { pathname } = useLocation()
  // A new time zone (D-068) or week start (D-069) opens the page again, so every date and week is
  // worked out again. Not Settings, where they are changed: its other sections keep their unsaved
  // edits, and its few dates follow on render.
  const pageKey = pathname === ROUTES.SETTINGS ? 'settings' : `${timeZone} ${weekStart}`

  // Browser tab title follows the current section
  useEffect(() => {
    document.title =
      activeItem.path === ROUTES.OVERVIEW ? 'Scholara' : `${activeItem.label} · Scholara`
  }, [activeItem])

  // Prevent the page behind the mobile drawer from scrolling
  useEffect(() => {
    if (!menuOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [menuOpen])

  // Close the drawer if the window grows to desktop size while it is open
  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY)
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) closeMenu()
    }
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [closeMenu])

  return (
    <div className="min-h-screen bg-canvas">
      <a
        href="#main-content"
        className="sr-only rounded-control bg-surface px-4 py-2 text-sm font-medium text-primary-600 shadow-overlay focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-60"
      >
        Skip to content
      </a>

      <Sidebar open={menuOpen} onClose={closeMenu} student={student} />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <Topbar
          onOpenMenu={() => setMenuOpen(true)}
          menuOpen={menuOpen}
          student={student}
        />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8"
        >
          <Outlet key={pageKey} />
        </main>
      </div>

      <ScrollRestoration />
    </div>
  )
}
