import { z } from './zod.ts'

/**
 * A name that patients have typed, because the list does not have it (FR-CAT-021). Nothing here says
 * who has typed it, in which request, or which pharmacy has answered.
 */
export const typedNameToCheck = z.strictObject({
  /** The same for all ways of writing it. */
  key: z.string().min(1).max(400),
  name: z.string(),
  strength: z.string().nullable(),
  form: z.string().nullable(),
  times: z.int().positive(),
  /** A pharmacy has said that it cannot be asked for here (FR-RSP-014). */
  isReported: z.boolean(),
})
export type TypedNameToCheck = z.infer<typeof typedNameToCheck>
export const typedNamesToCheck = z.array(typedNameToCheck)

/**
 * In the body and not in the address, which ends up in histories. `isReported` is what the person
 * has seen: who has not seen the report of a pharmacy cannot say that nothing is to do.
 */
export const checkTypedNameBody = typedNameToCheck.pick({ key: true, isReported: true })
export type CheckTypedNameBody = z.infer<typeof checkTypedNameBody>

/** A name that an administrator has blocked. Those of the national list are not among them. */
export const blockedName = z.strictObject({
  key: z.string().min(1).max(400),
  name: z.string(),
  at: z.iso.datetime(),
})
export type BlockedName = z.infer<typeof blockedName>
export const blockedNames = z.array(blockedName)

export const blockNameBody = z.strictObject({ name: z.string().trim().min(3).max(80) })
export type BlockNameBody = z.infer<typeof blockNameBody>
export const allowNameBody = blockedName.pick({ key: true })
export type AllowNameBody = z.infer<typeof allowNameBody>
