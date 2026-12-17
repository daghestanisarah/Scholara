import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  contentSecurityPolicy,
  headersFile,
  indexHtmlScriptHashes,
  inlineScriptHashes,
  securityHeaders,
} from '../../../scripts/securityHeaders'

const root = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url))

/** The headers the hosting must send (ARCHITECTURE.md → "Security headers for the hosting"). */
const HOSTED = {
  supabaseUrl: 'https://your-project-ref.supabase.co',
  scriptHashes: indexHtmlScriptHashes(root('index.html')),
  https: true,
}

describe('security headers (D-058)', () => {
  it('hashes every inline script exactly (whitespace included)', () => {
    expect(inlineScriptHashes('<script>a()</script><script type="module" src="/x.js"></script>')).toEqual([
      "'sha256-qVpDBgj7bpq5hMAcGp3AOc79J3Y1Z4HvySTwKrWDoy4='",
    ])
    expect(inlineScriptHashes('<script> a()</script>')).not.toEqual(inlineScriptHashes('<script>a()</script>'))
    expect(indexHtmlScriptHashes(root('index.html'))).toHaveLength(1) // the theme script
  })

  it('allows no inline code or styles except the hashed theme script, and only Supabase as an outside origin', () => {
    const csp = contentSecurityPolicy(HOSTED)
    expect(csp).not.toContain('unsafe-inline')
    expect(csp).not.toContain('unsafe-eval')
    expect(csp).toContain(`script-src 'self' ${HOSTED.scriptHashes[0]}`)
    expect(csp).toContain("connect-src 'self' https://your-project-ref.supabase.co;")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
    expect(csp.endsWith('upgrade-insecure-requests')).toBe(true)
    // Mock mode on http://127.0.0.1 (vite preview): no outside origin, no upgrade
    const local = contentSecurityPolicy({ scriptHashes: HOSTED.scriptHashes, https: false })
    expect(local).toContain("connect-src 'self';")
    expect(local).not.toContain('upgrade-insecure-requests')
  })

  it('HSTS only on HTTPS', () => {
    expect(securityHeaders(HOSTED)['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains')
    expect(securityHeaders({ ...HOSTED, https: false })).not.toHaveProperty('Strict-Transport-Security')
  })

  it('ARCHITECTURE.md lists exactly these headers (update the docs when index.html or the policy changes)', () => {
    const doc = readFileSync(root('docs/ARCHITECTURE.md'), 'utf8')
    const block = /<!-- security-headers:start -->\n```text\n([\s\S]*?)\n```\n<!-- security-headers:end -->/.exec(doc)?.[1]
    const expected = Object.entries(securityHeaders(HOSTED))
      .map(([name, value]) => `${name}: ${value}`)
      .join('\n')
    expect(block).toBe(expected)
  })

  it('the `_headers` file for Cloudflare sets every header on every path, within its line limit (D-063)', () => {
    const [path, ...lines] = headersFile(HOSTED).trimEnd().split('\n')
    expect(path).toBe('/*')
    expect(lines).toEqual(Object.entries(securityHeaders(HOSTED)).map(([name, value]) => `  ${name}: ${value}`))
    for (const line of lines) expect(line.length).toBeLessThan(2000)
    // Never a long cache for /assets/*: Cloudflare answers a missing old file with index.html under the
    // same rule, so a browser could keep that wrong file for a year (D-065). Its default is to re-check.
    expect(headersFile(HOSTED)).not.toMatch(/Cache-Control/i)
  })

  it('wrangler.jsonc publishes the build folder and opens the app for every page address', () => {
    const config = readFileSync(root('wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '')
    expect(JSON.parse(config)).toMatchObject({
      name: 'scholara',
      assets: { directory: './dist/', not_found_handling: 'single-page-application' },
    })
  })
})
