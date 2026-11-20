import { Card } from '@/components/ui/Card'
import { Logo } from '@/components/layout/Logo'

/**
 * Temporary placeholder confirming the stack and brand foundation work
 * (tokens, Card, logo, routing). Replace when the dashboard is built.
 */
export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4 sm:p-6">
      <Card padding="lg" className="w-full max-w-md text-center">
        <Logo className="mx-auto h-40" />
        <p className="mt-2 text-sm text-ink-muted">
          AI-powered student assistant. Design foundation is ready.
        </p>
      </Card>
    </main>
  )
}
