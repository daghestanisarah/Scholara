import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight, Menu, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { NotificationBell } from '@/components/layout/NotificationBell'
import { ProfileMenu } from '@/components/layout/ProfileMenu'
import { SIDEBAR_ID } from '@/components/layout/Sidebar'
import { useActiveNavItem } from '@/hooks/useActiveNavItem'
import { ROUTES } from '@/routes/paths'
import type { Student } from '@/types'

interface TopbarProps {
  onOpenMenu: () => void
  menuOpen: boolean
  student: Student | null
}

const SEARCH_PLACEHOLDER = 'Search Scholara…'

type Popover = 'notifications' | 'profile'

/** Sticky top bar: breadcrumb, search, notifications and profile. */
export function Topbar({ onOpenMenu, menuOpen, student }: TopbarProps) {
  const activeItem = useActiveNavItem()
  const location = useLocation()
  // Only one popover at a time. It belongs to the page it was opened on, so any navigation closes it.
  const [popover, setPopover] = useState<{ name: Popover; locationKey: string } | null>(null)
  const openPopover = popover?.locationKey === location.key ? popover.name : null
  const setOpen = (name: Popover) => (open: boolean) =>
    setPopover(open ? { name, locationKey: location.key } : null)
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

        <NotificationBell open={openPopover === 'notifications'} onOpenChange={setOpen('notifications')} />

        <div aria-hidden="true" className="hidden h-6 w-px bg-line sm:block" />

        <ProfileMenu student={student} open={openPopover === 'profile'} onOpenChange={setOpen('profile')} />
      </div>

      {mobileSearchOpen && (
        <form role="search" onSubmit={handleSearch} className="border-t border-line px-4 py-3 sm:px-6 lg:hidden">
          <Input type="search" icon={Search} placeholder={SEARCH_PLACEHOLDER} aria-label="Search" autoFocus />
        </form>
      )}
    </header>
  )
}
