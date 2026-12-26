import { z } from './zod.ts'

/**
 * What a live update says: only that something changed, never what (SAD §11.7).
 * The browser then asks for the new state, with the usual checks.
 */
export const liveEvent = z.enum(['changed', 'reset'])
export type LiveEvent = z.infer<typeof liveEvent>

/** Whose updates a page wants to hear. */
export const liveTopic = z.templateLiteral([z.enum(['patient', 'pharmacy']), ':', z.uuid()])
export type LiveTopic = z.infer<typeof liveTopic>

/**
 * One stream carries the news for every open page of a browser. Each message is an event and a
 * topic with a space between them, such as `changed pharmacy:…`. The topic `*` means everyone.
 */
export const liveTopics = z
  .union([liveTopic, z.array(liveTopic).max(50)])
  .optional()
  .transform((topics = []) => [topics].flat())
