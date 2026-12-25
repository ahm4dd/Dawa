import { base, depend, node, promise, react, unicorn, vitest } from '@infra-x/code-quality/lint'
import { defineConfig } from 'oxlint'

export default defineConfig({
  extends: [
    base(),
    unicorn(),
    depend(),
    node(),
    promise(),
    react(),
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
  ],
})
