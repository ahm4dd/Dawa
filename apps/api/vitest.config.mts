import { fileURLToPath } from 'node:url'

import swc from 'unplugin-swc'
import { defineConfig } from 'vitest/config'

const shared = {
  resolve: { alias: { '@': fileURLToPath(new URL('src', import.meta.url)) } },
  // Injection needs decorator metadata, which Vite does not write by itself.
  plugins: [
    swc.vite({
      jsc: {
        target: 'esnext',
        parser: { syntax: 'typescript', decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
        keepClassNames: true,
      },
    }),
  ],
}

const speed = 'src/__tests__/search-speed.spec.ts'

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      // Rules and settings. The rest is proven by the API tests.
      include: ['src/modules/*/domain/**', 'src/app/config/settings.ts'],
      exclude: ['src/modules/demo/**'],
      thresholds: { lines: 85, branches: 85 },
    },
    projects: [
      {
        ...shared,
        test: { name: 'unit', include: ['src/**/*.spec.ts'], exclude: ['src/__tests__/**'] },
      },
      // On the embedded database, or on PostgreSQL when TEST_DATABASE_URL is set.
      {
        ...shared,
        test: {
          name: 'api',
          include: ['src/__tests__/**/*.spec.ts'],
          exclude: [speed],
          testTimeout: 20_000,
          hookTimeout: 30_000,
        },
      },
      // After all others. Beside them it would measure how busy the computer is (NFR-PERF-03).
      {
        ...shared,
        test: {
          name: 'speed',
          include: [speed],
          testTimeout: 20_000,
          hookTimeout: 30_000,
          sequence: { groupOrder: 1 },
        },
      },
    ],
  },
})
