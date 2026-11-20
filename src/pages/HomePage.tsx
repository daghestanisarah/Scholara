import { GraduationCap } from 'lucide-react'

/**
 * Temporary placeholder confirming the stack works (React, Tailwind tokens,
 * Lucide icons, routing). Replace when the dashboard is built.
 */
export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
          <GraduationCap className="size-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-semibold">Scholara</h1>
        <p className="mt-2 text-sm text-ink-muted">
          AI-powered student assistant. Frontend environment is ready.
        </p>
      </div>
    </main>
  )
}
