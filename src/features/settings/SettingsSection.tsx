import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import type { SettingsSectionId } from '@/routes/settingsSections'

interface SettingsSectionProps {
  id: SettingsSectionId
  title: string
  description: ReactNode
  children: ReactNode
  /** Buttons row at the bottom (Save changes / Cancel), right-aligned. */
  footer?: ReactNode
}

/** One settings card: h2 + muted description, content, optional footer. */
export function SettingsSection({ id, title, description, children, footer }: SettingsSectionProps) {
  const headingId = `${id}-heading`
  return (
    <section id={id} aria-labelledby={headingId} className="scroll-mt-24">
      <Card padding="none">
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          {/* tabIndex lets the side nav move keyboard focus to the section */}
          <h2 id={headingId} tabIndex={-1} className="text-h2 text-ink focus:outline-none">
            {title}
          </h2>
          <div className="mt-0.5 text-sm text-ink-muted">{description}</div>
        </div>
        <div className="px-5 py-5 sm:px-6">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
            {footer}
          </div>
        )}
      </Card>
    </section>
  )
}
