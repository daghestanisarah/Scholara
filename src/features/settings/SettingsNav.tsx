import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'
import { SETTINGS_SECTIONS, type SettingsSectionId } from '@/routes/settingsSections'

/** Top-bar height + a little air: a section counts as "in view" once its top passes this line. */
const ACTIVE_LINE_PX = 120

/**
 * In-page section links (from `lg`, sticky). Highlights the section being read: the last one whose
 * top has scrolled above the active line, or the last section once the page is scrolled to the end.
 */
export function SettingsNav({ className }: { className?: string }) {
  const [active, setActive] = useState<SettingsSectionId>(SETTINGS_SECTIONS[0].id)

  useEffect(() => {
    const update = () => {
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      if (atEnd) {
        setActive(SETTINGS_SECTIONS[SETTINGS_SECTIONS.length - 1].id)
        return
      }
      let current: SettingsSectionId = SETTINGS_SECTIONS[0].id
      for (const section of SETTINGS_SECTIONS) {
        const element = document.getElementById(section.id)
        if (element && element.getBoundingClientRect().top <= ACTIVE_LINE_PX) current = section.id
      }
      setActive(current)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    // Section heights change without a scroll event (e.g. Moodle connect/disconnect, field errors,
    // or a restored scroll position before this mounted), so re-check whenever the page resizes too.
    const observer = new ResizeObserver(update)
    observer.observe(document.body)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      observer.disconnect()
    }
  }, [])

  const go = (id: SettingsSectionId) => {
    document.getElementById(id)?.scrollIntoView({ block: 'start' })
    // Move keyboard focus to the section heading without jumping again
    document.getElementById(`${id}-heading`)?.focus({ preventScroll: true })
  }

  return (
    <nav aria-label="Settings sections" className={cn('sticky top-24 self-start', className)}>
      <ul className="space-y-0.5">
        {SETTINGS_SECTIONS.map((section) => {
          const current = section.id === active
          return (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                aria-current={current ? 'true' : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  go(section.id)
                }}
                className={cn(
                  'relative flex h-9 items-center rounded-control px-3 text-sm font-medium transition-colors',
                  current ? 'bg-primary-50 text-primary-600' : 'text-ink-muted hover:bg-surface hover:text-ink',
                )}
              >
                {current && <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-primary-600" />}
                {section.label}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
