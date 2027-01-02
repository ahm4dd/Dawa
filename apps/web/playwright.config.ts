import { defineConfig, devices } from '@playwright/test'

import { DOOR_PORT, PUSH_PORT } from './e2e/ports'

const DEMO_PORT = 4173
const ACCOUNTS_PORT = 4174
const LICENCES_PORT = 4175
/** Set when the demo already runs, for example `BASE_URL=http://192.168.1.7:4000`. */
const running = process.env['BASE_URL']
const at = (port: number): string => `http://localhost:${port}`

export default defineConfig({
  testDir: 'e2e',
  // Every test resets the one shared demo.
  workers: 1,
  forbidOnly: Boolean(process.env['CI']),
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 360, height: 740 },
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'demo',
      testIgnore: /(accounts|licences|deadlines)\.spec\.ts/u,
      use: { baseURL: running ?? at(DEMO_PORT) },
    },
    // With real sign-in, which exists only over HTTPS and on localhost.
    ...(running
      ? []
      : [
          { name: 'accounts', testMatch: 'accounts.spec.ts', use: { baseURL: at(ACCOUNTS_PORT) } },
          {
            name: 'licences',
            testMatch: /(licences|deadlines)\.spec\.ts/u,
            use: { baseURL: at(LICENCES_PORT) },
          },
        ]),
  ],
  ...(running
    ? {}
    : {
        webServer: [
          {
            command: 'node --env-file=../api/demo.env ../api/dist/main.js',
            env: {
              PORT: String(DEMO_PORT),
              DATA_DIR: 'memory',
              PUSH_TEST_SERVICE: at(PUSH_PORT),
            },
            url: `${at(DEMO_PORT)}/v1/session`,
            reuseExistingServer: false,
          },
          {
            command: 'node e2e/accounts-server.mjs',
            env: { PORT: String(ACCOUNTS_PORT) },
            url: `${at(ACCOUNTS_PORT)}/v1/session`,
            reuseExistingServer: false,
          },
          {
            command: 'node --env-file=../api/demo.env e2e/licences-server.mjs',
            env: {
              PORT: String(LICENCES_PORT),
              DOOR_PORT: String(DOOR_PORT),
              DATA_DIR: 'memory',
            },
            url: `${at(LICENCES_PORT)}/v1/session`,
            reuseExistingServer: false,
          },
        ],
      }),
})
