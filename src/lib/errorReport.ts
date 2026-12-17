/**
 * What an error report contains (D-065), and the cleaning before it leaves the browser. Pure: the
 * sending is in `services/errorReporting.ts`. An error's message can quote the data it failed on, so
 * everything that could be the student's (emails, tokens, ids, quoted text) is removed here.
 */
import { matchPath } from 'react-router-dom'
import { ROUTES } from '@/routes/paths'

/** `render`: a page crashed; `chunk`: a page's code couldn't load; the others come from `window`. */
export type ErrorKind = 'render' | 'chunk' | 'unhandled' | 'promise'

export interface ErrorReport {
  kind: ErrorKind
  message: string
  stack: string | null
  /** The route's pattern, e.g. `/courses/:courseId`; never the address itself. */
  route: string
  appVersion: string
  userAgent: string
}

/** The same limits as the database (migration `20261217150000_error_reports.sql`). */
export const REPORT_LIMITS = { message: 500, stack: 4000, userAgent: 300 } as const

/** Longest text cleaned: far more than is kept, so a cut never leaves half an email behind. */
const MAX_INPUT = 20_000

/** Identifiers and property names in quotes are useful ('map'); sentences and long values may be the student's. */
function quoted(match: string, quote: string, text: string): string {
  return /^[\w.$:/[\]-]{1,40}$/.test(text) ? match : `${quote}[text]${quote}`
}

/** Removes what could identify the student or be their text. */
export function scrubText(input: string): string {
  return (
    input
      .slice(0, MAX_INPUT)
      // JSON errors quote the text they failed on
      .replace(/Unexpected token[\s\S]*?is not valid JSON/g, 'Unexpected token in JSON')
      .replace(/"[^"]*" is not valid JSON/g, 'Not valid JSON')
      .replace(/(JSON Parse error): .*/g, '$1')
      // Query strings and hashes of addresses
      .replace(/((?:https?|blob):\/\/[^\s?#"'()]+)[?#][^\s"'()]*/g, '$1')
      .replace(/[?&][\w.-]+=[^\s"'()]*/g, '')
      // Database errors: Key (code)=(CS101)
      .replace(/=\([^)\n]*\)/g, '=([removed])')
      .replace(/[\p{L}\p{N}._%+-]+(?:@|%40)[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu, '[email]')
      .replace(/\bBearer\s+\S+/gi, 'Bearer [token]')
      .replace(/\b(\w*(?:token|password|secret|apikey))(["']?\s*[=:]\s*["']?)[^\s"',;)}]+/gi, '$1$2[removed]')
      .replace(/\beyJ[\w-]+(?:\.[\w-]+)*/g, '[token]')
      .replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi, '[id]')
      // Any other long code with a digit in it, except the app's own file names (page-D3adB33f.js)
      .replace(/(?<![\w-])(?=[\w-]*\d)[\w-]{32,}(?![\w-])(?!\.(?:js|css))/g, '[token]')
      .replace(/(")([^"\n]*)"/g, quoted)
      .replace(/(`)([^`\n]*)`/g, quoted)
      .replace(/(?<!\w)(')([^\n]*?)'(?!\w)/g, quoted)
      // Our own messages quote file names like this
      .replace(/“[^\n]*”/g, '“[text]”')
  )
}

/** The pattern of the route `pathname` belongs to; an unknown address is not repeated. */
export function routePattern(pathname: string): string {
  return Object.values(ROUTES).find((pattern) => matchPath(pattern, pathname)) ?? '(unknown)'
}

/** Name and message of anything that was thrown. Objects other than errors are not read out. */
function describe(error: unknown): { message: string; stack: string | null } {
  if (typeof error === 'string') return { message: error, stack: null }
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    const name = 'name' in error && typeof error.name === 'string' ? error.name : 'Error'
    const stack = 'stack' in error && typeof error.stack === 'string' ? error.stack : null
    return { message: `${name}: ${error.message}`, stack: stack?.replace(error.message, () => scrubText(String(error.message))) ?? null }
  }
  return { message: `Thrown value of type ${typeof error}`, stack: null }
}

export function buildErrorReport(
  error: unknown,
  kind: ErrorKind,
  context: { pathname: string; appVersion: string; userAgent: string },
): ErrorReport {
  const { message, stack } = describe(error)
  return {
    kind,
    message: scrubText(message).slice(0, REPORT_LIMITS.message),
    stack: stack === null ? null : scrubText(stack).slice(0, REPORT_LIMITS.stack),
    route: routePattern(context.pathname),
    appVersion: context.appVersion,
    userAgent: context.userAgent.slice(0, REPORT_LIMITS.userAgent),
  }
}

/** Errors of the student's browser extensions, not of Scholara. */
export function isExtensionError(error: unknown): boolean {
  const stack = typeof error === 'object' && error !== null && 'stack' in error ? String(error.stack) : ''
  return /\b[\w-]+-extension:\/\//.test(stack)
}
