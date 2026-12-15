import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { indexHtmlScriptHashes, securityHeaders } from './scripts/securityHeaders.ts'
import { browserEnvProblems } from './src/lib/dataSource.ts'

/**
 * Refuses to start or build when the VITE_ variables (which all end up in the browser bundle) hold
 * a service-role or secret key, or supabase mode lacks its URL and public key (D-053).
 */
function browserEnvCheck(): Plugin {
  return {
    name: 'scholara-browser-env-check',
    configResolved(config) {
      const problems = browserEnvProblems(config.env)
      if (problems.length > 0) throw new Error(`Unsafe or incomplete environment (see .env.example):\n- ${problems.join('\n- ')}`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [browserEnvCheck(), react(), tailwindcss()],
    resolve: {
      alias: {
        // `@/...` maps to `src/...` (kept in sync with tsconfig.app.json "paths")
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    // `vite preview` (and so every e2e test) sends the hosting's security headers (D-058)
    preview: {
      headers: securityHeaders({
        supabaseUrl: env.VITE_DATA_SOURCE === 'supabase' ? env.VITE_SUPABASE_URL : undefined,
        scriptHashes: indexHtmlScriptHashes(fileURLToPath(new URL('./index.html', import.meta.url))),
        https: false,
      }),
    },
  }
})
