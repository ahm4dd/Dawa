import {
  base,
  depend,
  drizzle,
  node,
  promise,
  react,
  unicorn,
  vitest,
} from '@infra-x/code-quality/lint'
import { defineConfig } from 'oxlint'

export default defineConfig({
  extends: [
    base(),
    unicorn(),
    depend(),
    node(),
    promise(),
    react(),
    drizzle({
      rules: {
        'drizzle/enforce-delete-with-where': ['error', { drizzleObjectName: ['db', 'database'] }],
        'drizzle/enforce-update-with-where': ['error', { drizzleObjectName: ['db', 'database'] }],
      },
    }),
    vitest({ files: ['**/*.{test,spec}.{ts,tsx}', '**/__tests__/**/*.ts'] }),
  ],
  ignorePatterns: ['**/dist/**', '**/coverage/**', '**/dependency-fixtures/**'],
  rules: {
    // `i18next.use()` and `new pg.Client()` are how these packages are documented.
    'import/no-named-as-default-member': 'off',
    // Copies are clearer than changed parameters, and our lists are short.
    'oxc/no-map-spread': 'off',
  },
  overrides: [
    { files: ['**/__tests__/people.ts'], rules: { 'max-classes-per-file': 'off' } },
    {
      files: ['**/*.spec.ts'],
      rules: {
        // Tests start with the rule they prove, for example "INV-04 …".
        'vitest/prefer-lowercase-title': 'off',
        // Counts `?.` and `??`, which strict array types need, as conditions.
        'vitest/no-conditional-in-test': 'off',
      },
    },
    {
      files: ['apps/api/**/*.ts'],
      rules: {
        // NestJS modules are empty decorated classes, and injection needs the class at run time.
        'typescript/no-extraneous-class': ['error', { allowWithDecorator: true }],
        'typescript/consistent-type-imports': 'off',
      },
    },
    {
      // Application handlers inject ports (`Time`, `Random`) rather than calling `node:crypto` directly.
      files: ['apps/api/src/modules/*/application/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {
                name: 'node:crypto',
                message:
                  'Inject the Random port from @/shared-kernel/random.js instead of importing node:crypto in application/.',
              },
            ],
          },
        ],
      },
    },
    {
      // WS-1/WS-2 debt: migrate these untouched non-golden files to the Random port.
      files: [
        'apps/api/src/modules/reservation/application/commands/reserve.handler.ts',
        'apps/api/src/modules/identity/application/services/invitation.service.ts',
      ],
      rules: { 'no-restricted-imports': 'off' },
    },
    {
      // Demo reset and test cleanup intentionally reset/wipe tables without WHERE clauses.
      files: ['apps/api/src/modules/demo/**/*.ts'],
      rules: {
        'drizzle/enforce-delete-with-where': 'off',
        'drizzle/enforce-update-with-where': 'off',
      },
    },
    {
      files: ['apps/api/src/__tests__/**/*.ts'],
      rules: { 'drizzle/enforce-delete-with-where': 'off' },
    },
  ],
})
