import { format } from '@infra-x/code-quality/format'
import { defineConfig } from 'oxfmt'

export default defineConfig({
  ...format(),
  ignorePatterns: [
    'pnpm-lock.yaml',
    '**/dist/**',
    '**/coverage/**',
    '.data/**',
    'docs/**',
    'report/**',
    'analysis/**',
    '.github/**',
    '*.md',
  ],
})
