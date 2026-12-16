import { useEffect, useId, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Camera, ChevronDown, LogOut, UserRound, type LucideIcon } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { SIGN_OUT_STATE } from '@/features/auth/signOutNavigation'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useDismiss } from '@/hooks/useDismiss'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/cn'
import { academicYearLabel, displayFullName } from '@/lib/student'
import { THEME_OPTIONS } from '@/lib/theme'
import { ROUTES, SETTINGS_ANCHOR, settingsPath } from '@/routes/paths'
import type { Student } from '@/types'

interface ProfileMenuProps {
  student: Student | null
  /** Controlled by the top bar, so opening this closes the bell panel and the other way round. */
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Avatar + name button in the top bar that opens the account popover with the student's details. */
export function ProfileMenu({ student, open, onOpenChange }: ProfileMenuProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const theme = useTheme()
  const navigate = useNavigate()

  // Escape / outside click. Focus goes back to the button unless the click moved it somewhere else.
  // Closed by a navigation (a row or link was clicked): if focus was lost with the panel, bring it back
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !open && document.activeElement === document.body) buttonRef.current?.focus()
    wasOpen.current = open
  }, [open])

  useDismiss(containerRef, open, () => {
    if (containerRef.current?.contains(document.activeElement)) buttonRef.current?.focus()
    onOpenChange(false)
  })

  if (!student) {
    // Loading placeholder with the same footprint as the avatar
    return <div aria-hidden="true" className="size-9 rounded-full bg-line" />
  }

  const fullName = displayFullName(student)
  const close = () => onOpenChange(false)
  // No confirmation of its own, but it is a navigation, so Settings' "Leave without saving?" can stop
  // it. Signing out happens on arrival at /login (SignOutOnArrival); leaving the app shell also
  // resets the per-session UI (bell, search, drawer).
  const handleSignOut = () => {
    close()
    void navigate(ROUTES.LOGIN, { state: SIGN_OUT_STATE })
  }
  const details: { label: string; value: string }[] = [
    { label: 'Student number', value: student.studentNumber },
    { label: 'University', value: student.university },
    { label: 'Faculty', value: student.faculty },
    { label: 'Major', value: student.major },
    { label: 'Year', value: student.academicYear === undefined ? '' : academicYearLabel(student.academicYear) },
    { label: 'Semester', value: student.semester },
  ].filter((detail) => detail.value?.trim())

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Account menu for ${fullName}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
        className="flex items-center gap-2.5 rounded-control p-1 transition-colors hover:bg-canvas xl:pr-2"
      >
        <Avatar name={fullName} src={student.avatarUrl} />
        <span className="hidden text-left xl:block">
          <span className="block text-sm leading-5 font-medium text-ink">{fullName}</span>
          <span className="block text-xs text-ink-muted">
            {[student.major, student.academicYear === undefined ? '' : academicYearLabel(student.academicYear)]
              .filter(Boolean)
              .join(' · ')}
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
          className="absolute right-0 z-40 mt-2 w-72 rounded-overlay border border-line bg-surface p-1.5 shadow-overlay"
        >
          <div className="flex items-center gap-3 px-2.5 pt-2 pb-3">
            <Avatar name={fullName} src={student.avatarUrl} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink" title={fullName}>
                {fullName}
              </p>
              <p className="truncate text-xs text-ink-muted" title={student.email}>
                {student.email}
              </p>
            </div>
          </div>

          <dl className="mb-1.5 space-y-1.5 border-y border-line px-2.5 py-3 text-xs">
            {details.map((detail) => (
              <div key={detail.label} className="flex items-baseline justify-between gap-3">
                <dt className="shrink-0 text-ink-muted">{detail.label}</dt>
                <dd className="min-w-0 truncate text-right text-ink" title={detail.value}>
                  {detail.value}
                </dd>
              </div>
            ))}
          </dl>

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
          <MenuLink to={settingsPath(SETTINGS_ANCHOR.profile)} icon={UserRound} onSelect={close}>
            Profile & settings
          </MenuLink>
          <MenuLink to={settingsPath(SETTINGS_ANCHOR.photo)} icon={Camera} onSelect={close}>
            Change photo
          </MenuLink>
          <div className="mt-1.5 border-t border-line pt-1.5">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-sm text-ink transition-colors hover:bg-canvas"
            >
              <LogOut aria-hidden="true" className="size-4 text-ink-muted" />
              Sign out
            </button>
          </div>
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
