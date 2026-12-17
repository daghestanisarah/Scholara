/**
 * Recovery when a page's code can't be loaded (D-065). After a new deploy, an open tab still asks
 * for the old files; loading the page again gets the new version. `ErrorPage` uses this.
 */

/**
 * A missing old file comes back as index.html (the hosting's answer for unknown paths), so browsers
 * complain about its type instead of a failed request; some only in the console, some in the error:
 */
const LOAD_FAILURES = [
  /Failed to fetch dynamically imported module/i, // Chrome and Edge (also for a wrong type)
  /error loading dynamically imported module/i, // Firefox (also for a wrong type)
  /Importing a module script failed/i, // Safari
  /is not a valid JavaScript MIME type/i, // Safari, wrong type
  /Expected a JavaScript(?:-or-Wasm)? module script/i, // Chrome, wrong type
  /disallowed MIME type/i, // Firefox, wrong type
  /Unable to preload CSS/i, // Vite, a page's stylesheet
]

/** The browser couldn't load a page's file (not: the file loaded and its code crashed). */
export function isLoadFailure(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return LOAD_FAILURES.some((pattern) => pattern.test(message))
}

/** What `lazyPage` throws when a page's file can't be loaded. */
export class PageLoadError extends Error {
  /** A page with unsaved changes was open: the student decides when to reload. */
  readonly unsaved: boolean

  constructor(cause: unknown, unsaved: boolean) {
    super(cause instanceof Error ? cause.message : 'Failed to fetch dynamically imported module', { cause })
    this.name = 'PageLoadError'
    this.unsaved = unsaved
  }
}

export const RELOAD_KEY = 'scholara-auto-reload'
export const RELOAD_GUARD_MS = 10_000
/** A slow network must not leave the page blank for longer than this. */
export const CONNECTION_TIMEOUT_MS = 4_000

let pageLoaded = false

/** `lazyPage` reports every page that loaded, so a later failure in this tab may reload again. */
export function markPageLoaded(): void {
  pageLoaded = true
}

interface ReloadGuard {
  now: number
  /** When this document started loading. */
  documentStart: number
  /** A page's code has loaded since then. */
  pageLoaded: boolean
}

/**
 * Whether an automatic reload is allowed now, and if so remembers it. Never twice within 10 seconds.
 * On a slow connection the reload itself can take longer, so a document that was opened BY an
 * automatic reload and hasn't loaded a page yet doesn't reload again either. Without sessionStorage
 * a loop couldn't be noticed, so there is no automatic reload.
 */
export function claimAutoReload(guard: ReloadGuard): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? Number.NaN)
    if (!Number.isNaN(last)) {
      if (guard.now - last <= RELOAD_GUARD_MS) return false
      const openedByReload = guard.documentStart >= last && guard.documentStart - last <= RELOAD_GUARD_MS
      if (openedByReload && !guard.pageLoaded) return false
    }
    window.sessionStorage.setItem(RELOAD_KEY, String(guard.now))
    return true
  } catch {
    return false
  }
}

/** Asks our own server (same origin, so the CSP stays as it is), never the browser's cache. */
export async function canReachServer(): Promise<boolean> {
  try {
    const response = await fetch('/', { cache: 'no-store', signal: AbortSignal.timeout(CONNECTION_TIMEOUT_MS) })
    return response.ok
  } catch {
    return false
  }
}

/** What the error screen says. */
export const ERROR_TEXT = {
  crashed: 'Your data is safe. Reload the page to try again.',
  updated: 'Scholara was just updated. Reload to get the latest version.',
  offline: 'This page couldn’t load. Check your connection and reload.',
} as const

/** `updated` and `offline` are shown on the error screen; `reloading`: the page is about to go away. */
export type RecoveryOutcome = 'reloading' | 'updated' | 'offline'

/**
 * Decides what to do after a page's file couldn't be loaded. Being offline gives the same error as
 * an old file, and reloading would then leave the student on the browser's own offline page.
 * Returns null (and does nothing) when the student went to another page in the meantime.
 */
export async function recoverPageLoad(error: PageLoadError, cancelled: () => boolean): Promise<RecoveryOutcome | null> {
  const reachable = await canReachServer()
  if (cancelled()) return null
  if (!reachable) return 'offline'
  if (error.unsaved) return 'updated'
  if (!claimAutoReload({ now: Date.now(), documentStart: performance.timeOrigin, pageLoaded })) return 'updated'
  window.location.reload()
  return 'reloading'
}
