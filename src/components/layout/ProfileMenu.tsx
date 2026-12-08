import { useCallback, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, ChevronDown, UserRound, type LucideIcon } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useDismiss } from '@/hooks/useDismiss'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/cn'
import { academicYearLabel, displayFullName } from '@/lib/student'
import { THEME_OPTIONS } from '@/lib/theme'
import { ROUTES } from '@/routes/paths'
import type { Student } from '@/types'

/** Avatar + name button in the top bar that opens a small account popover. */
export function ProfileMenu({ student }: { student: Student | null }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const close = useCallback(() => setOpen(false), [])
  const theme = useTheme()

  useDismiss(containerRef, open, close)

  if (!student) {
    // Loading placeholder with the same footprint as the avatar
    return <div aria-hidden="true" className="size-9 rounded-full bg-line" />
  }

  const fullName = displayFullName(student)

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={`Account menu for ${fullName}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2.5 rounded-control p-1 transition-colors hover:bg-canvas xl:pr-2"
      >
        <Avatar name={fullName} />
        <span className="hidden text-left xl:block">
          <span className="block text-sm leading-5 font-medium text-ink">{fullName}</span>
          <span className="block text-xs text-ink-muted">
            {student.major} · {academicYearLabel(student.academicYear)}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn('size-4 text-ink-muted transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute right-0 z-40 mt-2 w-64 rounded-overlay border border-line bg-surface p-1.5 shadow-overlay"
        >
          <div className="mb-1.5 flex items-center gap-3 border-b border-line px-2.5 pt-1.5 pb-3">
            <Avatar name={fullName} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">{fullName}</p>
              <p className="truncate text-xs text-ink-muted">{student.email}</p>
              <p className="truncate text-xs text-ink-muted">{student.studentNumber}</p>
            </div>
          </div>
          <div className="mb-1.5 flex items-center justify-between gap-3 border-b border-line px-2.5 pb-2.5">
            <span className="text-sm text-ink">Theme</span>
            <SegmentedControl
              label="Theme"
              options={THEME_OPTIONS}
              value={theme.preference}
              onChange={theme.setPreference}
              iconOnly
            />
          </div>
          <MenuLink to={ROUTES.SETTINGS} icon={UserRound} onSelect={close}>
            Profile & settings
          </MenuLink>
          <MenuLink to={ROUTES.NOTIFICATIONS} icon={Bell} onSelect={close}>
            Notifications
          </MenuLink>
        </div>
      )}
    </div>
  )
}

interface MenuLinkProps {
  to: string
  icon: LucideIcon
  onSelect: () => void
  children: string
}

function MenuLink({ to, icon: Icon, onSelect, children }: MenuLinkProps) {
  return (
    <Link
      to={to}
      onClick={onSelect}
      className="flex h-9 items-center gap-2.5 rounded-control px-2.5 text-sm text-ink transition-colors hover:bg-canvas"
    >
      <Icon aria-hidden="true" className="size-4 text-ink-muted" />
      {children}
    </Link>
  )
}
