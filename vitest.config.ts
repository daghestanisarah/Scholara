import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// Every date in the unit tests is read in this time zone (the e2e tests use the same one)
process.env.TZ = 'Asia/Amman'

export default defineConfig((configEnv) =>
  mergeConfig(
    viteConfig(configEnv),
    defineConfig({
      test: {
        include: ['tests/unit/**/*.test.ts'],
        environment: 'node',
        // Freezes Date (only) at the shared NOW before each test file loads its modules
        setupFiles: ['tests/unit/setup.ts'],
        // Planning the mock semester three times takes a few seconds on a busy laptop
        testTimeout: 20_000,
      },
    }),
  ),
)
