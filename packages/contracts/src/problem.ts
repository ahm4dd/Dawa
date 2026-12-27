import { z } from './zod.ts'

/** What the server can refuse. docs/guides/errors.md says when, and what the person reads. */
export const problemCode = z.enum([
  'request-invalid',
  'too-many-packs',
  'too-many-medicines',
  'medicine-twice',
  'name-controlled',
  'name-nearly-controlled',
  'name-not-a-medicine',
  'wrong-hours',
  'signed-out',
  'passkey-refused',
  'forbidden',
  'confirm-first',
  'adults-only',
  'wrong-address',
  'not-found',
  'code-unknown',
  'invitation-invalid',
  'already-answered',
  'already-reserved',
  'last-passkey',
  'name-listed',
  'no-pharmacy-available',
  'not-offered',
  'offer-changed',
  'owner-exists',
  'owner-needed',
  'pharmacy-closed',
  'pharmacy-not-active',
  'wrong-state',
  'key-used',
  'too-many-tries',
  'too-many-typed-names',
  'unexpected',
])
export type ProblemCode = z.infer<typeof problemCode>

/** RFC 9457. `code` is stable; the web app translates it. `detail` is for developers. */
export const problem = z.object({
  type: z.string(),
  title: z.string(),
  status: z.int(),
  code: problemCode,
  detail: z.string().optional(),
  instance: z.string(),
})
export type Problem = z.infer<typeof problem>
