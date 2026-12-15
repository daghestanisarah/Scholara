import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// The same time zone as the unit and e2e tests (and the seed's local dates)
process.env.TZ = 'Asia/Amman'

/**
 * Integration tests against the LOCAL Supabase stack (`npm run db:start` first; tests/README.md).
 * One file at a time: they share one database, and the seed test reloads the demo account.
 */
export default defineConfig((configEnv) =>
  mergeConfig(
    viteConfig(configEnv),
    defineConfig({
      test: {
        include: ['tests/integration/**/*.test.ts'],
        environment: 'node',
        fileParallelism: false,
        testTimeout: 30_000,
        hookTimeout: 60_000,
      },
    }),
  ),
)
