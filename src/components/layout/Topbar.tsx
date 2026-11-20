import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, ChevronRight, Menu, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ProfileMenu } from '@/components/layout/ProfileMenu'
import { SIDEBAR_ID } from '@/components/layout/Sidebar'
import { useActiveNavItem } from '@/hooks/useActiveNavItem'
import { ROUTES } from '@/routes/paths'
import type { Student } from '@/types'

interface TopbarProps {
  onOpenMenu: () => void
  menuOpen: boolean
  unreadCount: number
  student: Student | null
}

const SEARCH_PLACEHOLDER = 'Search Scholara…'

/** Sticky top bar: breadcrumb, search, notifications and profile. */
export function Topbar({ onOpenMenu, menuOpen, unreadCount, student }: TopbarProps) {
  const activeItem = useActiveNavItem()
  const navigate = useNavigate()
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)

  // Search is visual only for now; results come with the search feature.
  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
  }

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="flex h-16 items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <Button
          variant="ghost"
          icon={Menu}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls={SIDEBAR_ID}
          onClick={onOpenMenu}
          className="-ml-2 lg:hidden"
        />

        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex items-center gap-1.5 text-sm">
            <li className="hidden sm:block">
              <Link to={ROUTES.OVERVIEW} className="text-ink-muted transition-colors hover:text-ink">
                Scholara
              </Link>
            </li>
            <li aria-hidden="true" className="hidden sm:block">
              <ChevronRight className="size-4 text-ink-muted" />
            </li>
            <li aria-current="page" className="truncate font-medium text-ink">
              {activeItem.label}
            </li>
          </ol>
        </nav>

        <form role="search" onSubmit={handleSearch} className="hidden w-56 lg:block xl:w-72">
          <Input type="search" icon={Search} placeholder={SEARCH_PLACEHOLDER} aria-label="Search" />
        </form>
        <Button
          variant="ghost"
          icon={Search}
          aria-label="Search"
          aria-expanded={mobileSearchOpen}
          onClick={() => setMobileSearchOpen((value) => !value)}
          className="lg:hidden"
        />

        <div className="relative">
          <Button
            variant="ghost"
            icon={Bell}
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            onClick={() => navigate(ROUTES.NOTIFICATIONS)}
          />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-2 size-2 rounded-full bg-danger ring-2 ring-surface"
            />
          )}
        </div>

        <div aria-hidden="true" className="hidden h-6 w-px bg-line sm:block" />

        <ProfileMenu student={student} />
      </div>

      {mobileSearchOpen && (
        <form role="search" onSubmit={handleSearch} className="border-t border-line px-4 py-3 sm:px-6 lg:hidden">
          <Input type="search" icon={Search} placeholder={SEARCH_PLACEHOLDER} aria-label="Search" autoFocus />
        </form>
      )}
    </header>
  )
}
