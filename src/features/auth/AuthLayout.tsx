import { useEffect, type ReactNode } from 'react'
import { Logo } from '@/components/layout/Logo'
import { Card } from '@/components/ui/Card'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useTheme } from '@/hooks/useTheme'
import { THEME_OPTIONS } from '@/lib/theme'

interface AuthLayoutProps {
  /** Browser tab title, e.g. "Sign in" → "Sign in · Scholara". */
  title: string
  heading: string
  subtitle: ReactNode
  children: ReactNode
}

/**
 * Shared frame for the sign-in pages (no sidebar or top bar): a centered card with the logo,
 * heading and subtitle, the compact theme control top-right and a muted footer line.
 */
export function AuthLayout({ title, heading, subtitle, children }: AuthLayoutProps) {
  const theme = useTheme()

  useEffect(() => {
    document.title = `${title} · Scholara`
  }, [title])

  return (
    <div className="flex min-h-screen flex-col bg-canvas px-4 py-4 sm:px-6">
      <div className="flex justify-end">
        <SegmentedControl
          label="Theme"
          options={THEME_OPTIONS}
          value={theme.preference}
          onChange={theme.setPreference}
          iconOnly
        />
      </div>

      <main className="flex flex-1 items-center justify-center py-6">
        <Card padding="lg" className="w-full max-w-md">
          <Logo className="mx-auto h-20" />
          <h1 className="mt-2 text-center text-h1 text-ink">{heading}</h1>
          <p className="mt-1 text-center text-sm text-ink-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </Card>
      </main>

      <footer className="pb-2 text-center text-xs text-ink-muted">Scholara: your AI study assistant</footer>
    </div>
  )
}
