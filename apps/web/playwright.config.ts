import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
/** Set when the demo already runs, for example `BASE_URL=http://192.168.1.7:4000`. */
const running = process.env['BASE_URL']

export default defineConfig({
  testDir: 'e2e',
  // Every test resets the one shared demo.
  workers: 1,
  forbidOnly: Boolean(process.env['CI']),
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: running ?? `http://localhost:${PORT}`,
    viewport: { width: 360, height: 740 },
    trace: 'retain-on-failure',
  },
  ...(running
    ? {}
    : {
        webServer: {
          command: 'node --env-file=../api/demo.env ../api/dist/main.js',
          env: { PORT: String(PORT), DATA_DIR: 'memory' },
          url: `http://localhost:${PORT}/v1/session`,
          reuseExistingServer: false,
        },
      }),
})
