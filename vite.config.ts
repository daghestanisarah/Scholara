import { execFileSync } from 'node:child_process'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { headersFile, indexHtmlScriptHashes, securityHeaders } from './scripts/securityHeaders.ts'
import { browserEnvProblems, hostedEnvProblems } from './src/lib/dataSource.ts'

/**
 * Refuses to start or build when the VITE_ variables (which all end up in the browser bundle) hold
 * a service-role or secret key, or supabase mode lacks its URL and public key (D-053). A build on the
 * hosting (Cloudflare sets WORKERS_CI) must also use the hosted database (D-063).
 */
function browserEnvCheck(): Plugin {
  return {
    name: 'scholara-browser-env-check',
    configResolved(config) {
      const problems = browserEnvProblems(config.env)
      if (process.env.WORKERS_CI) problems.push(...hostedEnvProblems(config.env))
      if (problems.length > 0) throw new Error(`Unsafe or incomplete environment (see .env.example):\n- ${problems.join('\n- ')}`)
    },
  }
}

/**
 * Supabase builds contain no demo data (D-062): every export of src/data/mock becomes `undefined`.
 * The services never read it in this mode, and one that still did would fail at once in the e2e
 * tests instead of quietly showing a student someone else's (fictional) semester.
 */
function withoutMockData(): Plugin {
  return {
    name: 'scholara-without-mock-data',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('/src/data/mock/')) return null
      const names = [...code.matchAll(/^export (?:const|function) (\w+)/gm)].map(([, name]) => name)
      return { code: names.map((name) => `export const ${name} = undefined`).join('\n') || 'export {}', map: null }
    },
  }
}

/** Writes `_headers` (the security headers for the hosting, D-063) into the build. */
function hostingHeaders(supabaseUrl: string | undefined, scriptHashes: string[]): Plugin {
  return {
    name: 'scholara-hosting-headers',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: '_headers', source: headersFile({ supabaseUrl, scriptHashes, https: true }) })
    },
  }
}

/** The commit being built: Cloudflare says which one; on this machine git does. */
function commitHash(): string {
  if (process.env.WORKERS_CI_COMMIT_SHA) return process.env.WORKERS_CI_COMMIT_SHA
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return 'unknown'
  }
}

/**
 * Writes the commit into index.html, for the error reports (D-065). Not a `define`: the commit would
 * then be in the main file, so every deploy would rename the app's files and make open tabs reload,
 * even when no code changed.
 */
function appVersionTag(): Plugin {
  return {
    name: 'scholara-app-version',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'app-version', content: commitHash() }, injectTo: 'head' }],
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const supabaseUrl = env.VITE_DATA_SOURCE === 'supabase' ? env.VITE_SUPABASE_URL : undefined
  const scriptHashes = indexHtmlScriptHashes(fileURLToPath(new URL('./index.html', import.meta.url)))
  return {
    plugins: [browserEnvCheck(), react(), tailwindcss(), appVersionTag(), hostingHeaders(supabaseUrl, scriptHashes), ...(env.VITE_DATA_SOURCE === 'supabase' ? [withoutMockData()] : [])],
    resolve: {
      alias: {
        // `@/...` maps to `src/...` (kept in sync with tsconfig.app.json "paths")
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    // `vite preview` (and so every e2e test) sends the hosting's security headers (D-058)
    preview: {
      headers: securityHeaders({ supabaseUrl, scriptHashes, https: false }),
    },
  }
})
