import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vite'

/** One file without imports, at an address that never changes: the browser looks there for news. */
export default defineConfig({
  publicDir: false,
  build: {
    emptyOutDir: false,
    rolldownOptions: {
      input: fileURLToPath(new URL('worker/service-worker.ts', import.meta.url)),
      output: { format: 'iife', entryFileNames: 'service-worker.js' },
    },
  },
})
