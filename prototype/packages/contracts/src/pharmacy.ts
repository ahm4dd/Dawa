import { z } from './zod.ts'

export const pharmacyRef = z.strictObject({ id: z.uuid(), number: z.int() })
export const pharmacyList = z.array(pharmacyRef)
export type PharmacyRef = z.infer<typeof pharmacyRef>

/** Hours and minutes in Asia/Baghdad. */
const timeOfDay = z.iso.time({ precision: -1 })

/** What a patient sees of a pharmacy that has the medicine (FR-RSP-021). */
export const pharmacyDetails = pharmacyRef.extend({
  address: z.strictObject({ ckb: z.string(), ar: z.string(), en: z.string() }),
  /** The same every day. `closes` before `opens` means after midnight. */
  hours: z.strictObject({ opens: timeOfDay, closes: timeOfDay }),
  phone: z.string(),
})
export type PharmacyDetails = z.infer<typeof pharmacyDetails>

/** What a pharmacy sees of itself. Patients never get the pause. */
export const pharmacyProfile = pharmacyDetails.extend({
  /** Null while the pharmacy gets new requests. `until` is null when it is paused until resumed. */
  pause: z.strictObject({ until: z.iso.datetime().nullable() }).nullable(),
})
export type PharmacyProfile = z.infer<typeof pharmacyProfile>

/** FR-PHA-020. Null means until resumed. */
export const pauseBody = z.strictObject({ minutes: z.literal([15, 30, 60]).nullable() })
export type PauseBody = z.infer<typeof pauseBody>
