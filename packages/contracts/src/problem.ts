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
  'push-unknown',
  'signed-out',
  'passkey-refused',
  'forbidden',
  'confirm-first',
  'adults-only',
  'asking-paused',
  'wrong-address',
  'not-found',
  'code-unknown',
  'invitation-invalid',
  'already-answered',
  'already-reserved',
  'last-passkey',
  'name-listed',
  'name-recalled',
  'name-not-blockable',
  'no-pharmacy-available',
  'not-offered',
  'offer-changed',
  'owner-exists',
  'licence-taken',
  'owner-needed',
  'recalled-already',
  'recall-unchecked',
  'all-recalled',
  'asked-already',
  'too-many-open',
  'too-many-reserved',
  'pharmacy-closed',
  'pharmacy-not-active',
  'wrong-state',
  'too-many-devices',
  'key-used',
  'too-many-requests',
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
  /** The same wish is refused until then. Without it, more than time stands against it. */
  until: z.iso.datetime().optional(),
  /** The caller's own request that is there already. */
  requestId: z.uuid().optional(),
  /** Which line of the question it is about, from 0. */
  line: z.int().min(0).optional(),
})
export type Problem = z.infer<typeof problem>
