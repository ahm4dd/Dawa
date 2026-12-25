import { z } from './zod.ts'

/** RFC 9457. `code` is stable; the web app translates it. `detail` is for developers. */
export const problem = z.object({
  type: z.string(),
  title: z.string(),
  status: z.int(),
  code: z.string(),
  detail: z.string().optional(),
  instance: z.string(),
})
export type Problem = z.infer<typeof problem>
