/**
 * Automatic error reports (D-065): supabase mode saves them in our own database, mock mode only
 * writes them to the console. `lib/errorReport.ts` removes everything personal first.
 * Reporting never throws and nobody waits for it: it must not cause a second error.
 */
import { getAuthState } from '@/hooks/useAuth'
import { buildErrorReport, isExtensionError, type ErrorKind, type ErrorReport } from '@/lib/errorReport'
import { IS_SUPABASE } from './dataSource'
import { supabaseSendReport } from './supabase/errorReporting'

/** Mock: nothing leaves the browser. */
async function mockSendReport(report: ErrorReport): Promise<void> {
  console.info('Error report (demo mode, not sent):', report)
}

const sendReport = IS_SUPABASE ? supabaseSendReport : mockSendReport

/** Reports already sent since the page was loaded (route and message). */
const sent = new Set<string>()

/** The commit this build was made from (a meta tag, written by vite.config.ts). */
function appVersion(): string {
  return document.querySelector('meta[name="app-version"]')?.getAttribute('content') ?? 'dev'
}

/** Reports an error once per message and route. Signed out: nothing is sent. */
export function reportError(error: unknown, kind: ErrorKind): void {
  try {
    if (isExtensionError(error)) return
    const report = buildErrorReport(error, kind, {
      pathname: window.location.pathname,
      appVersion: appVersion(),
      userAgent: navigator.userAgent,
    })
    if (getAuthState().status !== 'signed_in') {
      if (import.meta.env.DEV) console.info('Error report (signed out, not sent):', report)
      return
    }
    const key = `${report.route} ${report.message}`
    if (sent.has(key)) return
    sent.add(key)
    sendReport(report).catch(() => {})
  } catch {
    // Never a second error
  }
}

/** Reports what no page caught. Called once by `main.tsx`. */
export function startErrorReporting(): void {
  window.addEventListener('error', (event) => {
    // Without an error object it is browser noise (e.g. "ResizeObserver loop…") or a blocked file
    if (event.error) reportError(event.error, 'unhandled')
  })
  window.addEventListener('unhandledrejection', (event) => reportError(event.reason, 'promise'))
}
