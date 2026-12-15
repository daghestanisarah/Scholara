import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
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
export default defineConfig({
  plugins: [browserEnvCheck(), react(), tailwindcss()],
  resolve: {
    alias: {
      // `@/...` maps to `src/...` (kept in sync with tsconfig.app.json "paths")
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
