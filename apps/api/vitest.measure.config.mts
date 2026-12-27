import { defineConfig } from 'vitest/config'

import base from './vitest.config.mts'

/**
 * A laptop has too little memory for all tests at once. Delete `.vitest`, run
 * `pnpm test:coverage:part --shard=1/12` up to `12/12`, and then `pnpm test:coverage:merge`.
 * Only the merge is judged, because one part runs little of the code. It does not see a file that
 * is newer than the parts.
 */
const isPart = process.argv.some((argument) => argument.startsWith('--shard'))

/**
 * What the unit and the API tests reach together (NFR-MNT-02). The numbers are what was reached on
 * 27 December 2026, without the part after the comma; 90.08% of all branches became 89, because 90
 * would leave room for one branch. They may rise. To lower one needs a reason in the pull request,
 * and never below the 80 and 60 per cent of lines that the SRS asks for.
 */
const thresholds = {
  'lines': 96,
  'branches': 89,
  // Whoever moves these folders must change this: a pattern that finds no file passes in silence.
  'src/modules/*/{domain,application}/**': { lines: 99, branches: 93 },
}

export default defineConfig({
  test: {
    ...base.test,
    coverage: {
      provider: 'v8',
      // Also what no test loads at all, such as main.ts.
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts', 'src/__tests__/**', 'src/modules/*/application/testing/**'],
      reporter: ['text-summary', 'json-summary', 'html'],
      reportsDirectory: 'coverage/all',
      ...(!isPart && { thresholds }),
    },
  },
})
