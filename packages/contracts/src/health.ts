import { z } from './zod.ts'

/** For whoever runs the server, not for people: it says nothing about the reason (NFR-OBS-04). */
export const health = z.strictObject({ ok: z.boolean() })
export type Health = z.infer<typeof health>
