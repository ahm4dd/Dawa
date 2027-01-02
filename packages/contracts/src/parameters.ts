import { z } from './zod.ts'

/** As in SRS Appendix B, for example `P-04`. */
const parameterId = z.string().regex(/^P-\d{1,3}[a-z]?$/u)
const value = z.int().min(0).max(100_000)

/** One limit or time that administrators decide for everyone (FR-ADM-020). */
export const parameter = z.strictObject({
  id: parameterId,
  value,
  standard: value,
  /** What is possible now. Other values can make it less than in Appendix B. */
  least: value,
  most: value,
  unit: z.enum(['min', 'hours', 'days', 'count', 'packs']),
  /** It counts at once. Otherwise only for what begins later (FR-ADM-021). */
  isLive: z.boolean(),
})
export type Parameter = z.infer<typeof parameter>

export const parameterList = z.strictObject({
  version: z.int().positive(),
  parameters: z.array(parameter),
})
export type ParameterList = z.infer<typeof parameterList>

export const LONGEST_REASON = 300
export const changeParameterBody = z.strictObject({
  id: parameterId,
  value,
  reason: z.string().trim().min(3).max(LONGEST_REASON),
  /** What the person has seen. If it is not the newest, nothing is changed. */
  version: z.int().positive(),
})
export type ChangeParameterBody = z.infer<typeof changeParameterBody>

/** What was changed, when, by whom and why (FR-ADM-022). */
export const parameterChange = z.strictObject({
  version: z.int().positive(),
  at: z.iso.datetime(),
  /** Nobody is named if the person is no administrator any more. */
  by: z.string().nullable(),
  /** It came with a new version of Dawa, and the reason is not meant for people. */
  isMigration: z.boolean(),
  reason: z.string(),
  changes: z.array(z.strictObject({ id: parameterId, from: value.nullable(), to: value })),
})
export type ParameterChange = z.infer<typeof parameterChange>
export const parameterChanges = z.array(parameterChange)
