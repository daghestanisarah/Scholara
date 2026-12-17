/**
 * The HTTP security headers the hosting must send with every page (D-058), and the same headers on
 * `vite preview`, so the whole e2e suite runs under the Content-Security-Policy (any violation is a
 * console error, which fails a test). Not used by the dev server: Vite's hot reload needs inline scripts.
 *
 * Why HTTP headers and not a <meta> tag: `frame-ancestors`, `report-to` and `sandbox` are ignored
 * in a meta CSP, and HSTS, nosniff and the other headers only exist as headers.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

export interface SecurityHeaderOptions {
  /** The Supabase project URL the browser may call (supabase mode); omit in mock mode. */
  supabaseUrl?: string
  /** `'sha256-…'` sources for the inline scripts in index.html (see `inlineScriptHashes`). */
  scriptHashes: string[]
  /** Only on HTTPS hosting: HSTS and `upgrade-insecure-requests` (they'd break http://127.0.0.1). */
  https: boolean
}

/** CSP hash sources of every inline <script> in an HTML document (the theme script in index.html). */
export function inlineScriptHashes(html: string): string[] {
  return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    ([, body]) => `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`,
  )
}

/** The inline-script hashes of the project's index.html (the built file keeps the script byte for byte). */
export function indexHtmlScriptHashes(indexHtmlPath: string): string[] {
  return inlineScriptHashes(readFileSync(indexHtmlPath, 'utf8'))
}

export function contentSecurityPolicy({ supabaseUrl, scriptHashes, https }: SecurityHeaderOptions): string {
  const supabase = supabaseUrl ? [new URL(supabaseUrl).origin] : []
  const directives: [string, ...string[]][] = [
    ['default-src', "'self'"],
    // The app's own modules plus the theme script that runs before the first paint (by hash)
    ['script-src', "'self'", ...scriptHashes],
    // Styles come from the built CSS file; React sets `style` through the DOM, which CSP allows
    ['style-src', "'self'"],
    // Profile photos are data URLs; uploaded files are shown from blob: URLs
    ['img-src', "'self'", 'data:', 'blob:'],
    ['font-src', "'self'"],
    // Only the app itself and the Supabase API (REST and Auth)
    ['connect-src', "'self'", ...supabase],
    ['object-src', "'none'"],
    ['base-uri', "'self'"],
    ['form-action', "'self'"],
    ['frame-ancestors', "'none'"],
    ...(https ? [['upgrade-insecure-requests'] as [string]] : []),
  ]
  return directives.map((parts) => parts.join(' ')).join('; ')
}

/** Every header, as name → value. */
export function securityHeaders(options: SecurityHeaderOptions): Record<string, string> {
  return {
    'Content-Security-Policy': contentSecurityPolicy(options),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    ...(options.https ? { 'Strict-Transport-Security': 'max-age=63072000; includeSubDomains' } : {}),
  }
}

/**
 * The `_headers` file Cloudflare reads from the published folder (D-063): every header on every path.
 * Written into each build, so the Supabase address and the script hash always match what is published.
 */
export function headersFile(options: SecurityHeaderOptions): string {
  const lines = Object.entries(securityHeaders(options)).map(([name, value]) => `  ${name}: ${value}`)
  return `/*\n${lines.join('\n')}\n`
}
