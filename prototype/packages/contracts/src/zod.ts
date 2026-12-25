import { z } from 'zod'

// zod normally builds faster checks with `new Function`, which our content security
// policy forbids in the browser. Our messages are small, so the plain checks are enough.
// This must run before the first schema exists, so every schema file imports `z` from here.
z.config({ jitless: true })

export { z } from 'zod'
export type { ZodType } from 'zod'
