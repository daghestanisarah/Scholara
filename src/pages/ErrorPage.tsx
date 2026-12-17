import { useEffect, useRef, useState } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'
import { PageLoading } from '@/components/layout/PageLoading'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import type { ErrorKind } from '@/lib/errorReport'
import { ERROR_TEXT, PageLoadError, recoverPageLoad, type RecoveryOutcome } from '@/lib/pageRecovery'
import NotFoundPage from '@/pages/NotFoundPage'
import { ROUTES } from '@/routes/paths'
import { reportError } from '@/services/errorReporting'

export interface ErrorPageProps {
  /** Inside the app shell: only the content area is replaced, the sidebar and top bar stay. */
  inShell?: boolean
}

/**
 * Every route error ends here (D-065): an unknown URL shows NotFoundPage, a page whose file couldn't
 * be loaded tries to recover first, and anything else shows the error screen.
 */
export default function ErrorPage({ inShell = false }: ErrorPageProps) {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />
  if (error instanceof PageLoadError) return <PageLoadFailed error={error} inShell={inShell} />
  return <ErrorScreen error={error} text={ERROR_TEXT.crashed} kind="render" inShell={inShell} />
}

/** Blank (like a page that is loading) until it is clear whether a reload helps. */
function PageLoadFailed({ error, inShell }: { error: PageLoadError; inShell: boolean }) {
  const [outcome, setOutcome] = useState<RecoveryOutcome | null>(null)

  useEffect(() => {
    let cancelled = false
    void recoverPageLoad(error, () => cancelled).then((result) => {
      if (!cancelled) setOutcome(result)
    })
    return () => {
      cancelled = true
    }
  }, [error])

  if (outcome === null || outcome === 'reloading') return <PageLoading />
  // A lost connection is not a bug: not reported
  return <ErrorScreen error={error} text={ERROR_TEXT[outcome]} kind={outcome === 'updated' ? 'chunk' : undefined} inShell={inShell} />
}

interface ErrorScreenProps {
  error: unknown
  text: string
  /** How to report the error; absent: not reported. */
  kind?: ErrorKind
  inShell: boolean
}

function ErrorScreen({ error, text, kind, inShell }: ErrorScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  // The shell already has the page's <main>
  const Wrapper = inShell ? 'div' : 'main'

  useEffect(() => headingRef.current?.focus(), [])
  useEffect(() => {
    if (kind) reportError(error, kind)
  }, [error, kind])

  return (
    <Wrapper className={cn('flex flex-col items-center justify-center gap-3 p-6 text-center', inShell ? 'min-h-96' : 'min-h-screen')}>
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold focus:outline-none">
        Something went wrong
      </h1>
      <p role="alert" className="max-w-md text-sm text-ink-muted">
        {text}
      </p>
      <div className="mt-2 flex flex-col items-center gap-4">
        <Button onClick={() => window.location.reload()}>Reload</Button>
        <Link to={ROUTES.OVERVIEW} className="text-sm font-medium text-primary-600 hover:text-primary-700">
          Go to Overview
        </Link>
      </div>
      {import.meta.env.DEV && (
        <details className="mt-4 w-full max-w-2xl text-left text-xs text-ink-muted">
          <summary>Details (only in development)</summary>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap">
            {error instanceof Error ? (error.stack ?? error.message) : String(error)}
          </pre>
        </details>
      )}
    </Wrapper>
  )
}
