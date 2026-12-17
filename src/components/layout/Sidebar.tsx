import { useEffect, useRef } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { GraduationCap, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Logo } from '@/components/layout/Logo'
import { useDismiss } from '@/hooks/useDismiss'
import { useHasMoreBelow } from '@/hooks/useHasMoreBelow'
import { cn } from '@/lib/cn'
import { NAV_ITEMS, NAV_SECTIONS, type NavItem } from '@/routes/navigation'
import { preloadPage } from '@/routes/lazyPages'
import { ROUTES } from '@/routes/paths'
import type { Student } from '@/types'

export const SIDEBAR_ID = 'app-sidebar'

interface SidebarProps {
  /** Drawer state on screens below `lg`. Ignored on desktop, where the sidebar is always visible. */
  open: boolean
  onClose: () => void
  student: Student | null
}

/**
 * Main navigation.
 * Desktop (≥ lg): fixed 256px column on the left.
 * Tablet/mobile: off-canvas drawer opened from the top bar's menu button.
 */
export function Sidebar({ open, onClose, student }: SidebarProps) {
  const panelRef = useRef<HTMLElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const navHasMoreBelow = useHasMoreBelow(navRef)

  useDismiss(panelRef, open, onClose)

  // Move keyboard focus into the drawer when it opens
  useEffect(() => {
    if (open) closeButtonRef.current?.focus()
  }, [open])

  return (
    <>
      {/* Backdrop (mobile/tablet only) */}
      <div
        aria-hidden="true"
        className={cn(
          'fixed inset-0 z-40 bg-backdrop transition-opacity duration-200 lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />

      <aside
        id={SIDEBAR_ID}
        ref={panelRef}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-surface duration-200',
          // Opening: become visible instantly (so focus can move in), then slide.
          // Closing: keep visible while sliding out, then hide (removes it from tab order).
          open
            ? 'visible translate-x-0 transition-transform'
            : 'invisible -translate-x-full transition-[transform,visibility]',
          'lg:visible lg:translate-x-0',
        )}
      >
        <div className="relative flex h-28 shrink-0 items-center justify-center border-b border-line">
          <Link to={ROUTES.OVERVIEW} onClick={onClose} className="rounded-control">
            <Logo className="h-24" />
          </Link>
          <Button
            ref={closeButtonRef}
            variant="ghost"
            size="sm"
            icon={X}
            aria-label="Close menu"
            onClick={onClose}
            className="absolute top-3 right-3 lg:hidden"
          />
        </div>

        {/* Short windows: tighter spacing keeps every item visible down to ~560px tall;
            below that the list scrolls, with a fade hinting there is more. */}
        <div className="relative flex min-h-0 flex-1 flex-col">
          <nav
            ref={navRef}
            aria-label="Main"
            className="flex-1 overflow-y-auto px-3 py-5 short:py-3"
          >
            {NAV_SECTIONS.map((section) => (
              <div key={section.id} className="mb-6 last:mb-0 short:mb-3">
                <p className="px-3 pb-2 text-xs font-medium text-ink-muted short:pb-1">
                  {section.label}
                </p>
                <ul className="space-y-0.5">
                  {NAV_ITEMS.filter((item) => item.section === section.id).map((item) => (
                    <li key={item.path}>
                      <SidebarLink item={item} onNavigate={onClose} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <div
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-linear-to-t from-surface to-transparent transition-opacity duration-150',
              navHasMoreBelow ? 'opacity-100' : 'opacity-0',
            )}
          />
        </div>

        <div className="shrink-0 border-t border-line p-3 short:py-2">
          <SemesterInfo student={student} />
        </div>
      </aside>
    </>
  )
}

interface SidebarLinkProps {
  item: NavItem
  onNavigate: () => void
}

function SidebarLink({ item, onNavigate }: SidebarLinkProps) {
  const Icon = item.icon

  return (
    <NavLink
      to={item.path}
      end={item.path === ROUTES.OVERVIEW}
      onClick={onNavigate}
      // Start loading the page's code on hover or keyboard focus, before the click (D-035)
      onMouseEnter={() => preloadPage(item.path)}
      onFocus={() => preloadPage(item.path)}
      className={({ isActive }) =>
        cn(
          'group relative flex h-10 short:h-9 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors',
          isActive
            ? 'bg-primary-50 text-primary-600'
            : 'text-ink-muted hover:bg-canvas hover:text-ink',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span
              aria-hidden="true"
              className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-primary-600"
            />
          )}
          <Icon
            aria-hidden="true"
            className={cn(
              'size-5 shrink-0',
              isActive ? 'text-primary-600' : 'text-ink-muted group-hover:text-ink',
            )}
          />
          <span className="truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  )
}

function SemesterInfo({ student }: { student: Student | null }) {
  return (
    <div className="flex items-center gap-3 rounded-control bg-canvas px-3 py-2.5 short:py-1.5">
      <GraduationCap aria-hidden="true" className="size-5 shrink-0 text-primary-600" />
      {student ? (
        <div className="min-w-0">
          {/* Short windows: one line, "Fall 2026 · Week 11"; the university line is dropped. */}
          <p className="truncate text-sm font-medium text-ink">
            {student.semester || `Week ${student.currentWeek}`}
            {student.semester && (
              <span className="hidden font-normal text-ink-muted short:inline">
                {' · '}Week {student.currentWeek}
              </span>
            )}
          </p>
          <p className="truncate text-xs text-ink-muted short:hidden">
            {[student.semester && `Week ${student.currentWeek}`, student.university].filter(Boolean).join(' · ')}
          </p>
        </div>
      ) : (
        <div className="flex-1 space-y-1.5" aria-hidden="true">
          <div className="h-3.5 w-20 rounded bg-line" />
          <div className="h-3 w-32 rounded bg-line short:hidden" />
        </div>
      )}
    </div>
  )
}
