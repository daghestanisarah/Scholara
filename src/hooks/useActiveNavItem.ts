import { matchPath, useLocation } from 'react-router-dom'
import { NAV, NAV_ITEMS, type NavItem } from '@/routes/navigation'
import { ROUTES } from '@/routes/paths'

/** The nav item matching the current URL (nested paths like /courses/cs301 match "My Courses"). */
export function useActiveNavItem(): NavItem {
  const { pathname } = useLocation()
  return (
    NAV_ITEMS.find((item) =>
      matchPath({ path: item.path, end: item.path === ROUTES.OVERVIEW }, pathname),
    ) ?? NAV.overview
  )
}
