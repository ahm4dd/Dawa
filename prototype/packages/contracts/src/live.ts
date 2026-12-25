import { z } from './zod.ts'

/**
 * What a live update says: only that something changed, never what (SAD §11.7).
 * The browser then asks for the new state, with the usual checks.
 */
export const liveEvent = z.enum(['changed', 'reset'])
export type LiveEvent = z.infer<typeof liveEvent>
