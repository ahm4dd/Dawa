import { z } from './zod.ts'

export const pharmacyRef = z.strictObject({ id: z.uuid(), number: z.int() })
export const pharmacyList = z.array(pharmacyRef)
export type PharmacyRef = z.infer<typeof pharmacyRef>

/** What a patient sees of a pharmacy that has the medicine (FR-RSP-021). */
export const pharmacyDetails = pharmacyRef.extend({
  address: z.strictObject({ ckb: z.string(), ar: z.string(), en: z.string() }),
  /**
   * When it is open: the current period, if it is open, and those of the coming week, in order.
   * Periods that touch are one. `from` is null if it began more than a day ago, and `until` if it
   * goes on for longer than that week.
   */
  openings: z.array(
    z.strictObject({
      from: z.iso.datetime().nullable(),
      until: z.iso.datetime().nullable(),
    }),
  ),
  phone: z.string(),
})
export type PharmacyDetails = z.infer<typeof pharmacyDetails>

/** What a pharmacy sees of itself. Patients never get the pause. */
export const pharmacyProfile = pharmacyDetails.extend({
  /** Null while the pharmacy gets new requests. `until` is null when it is paused until resumed. */
  pause: z.strictObject({ until: z.iso.datetime().nullable() }).nullable(),
  /** Only an active pharmacy is asked and can answer (INV-21). */
  participation: z.enum(['active', 'waiting', 'refused', 'licence-ended', 'suspended', 'left']),
  /** Why it was refused or suspended (FR-PHA-006). */
  reason: z
    .enum(['licence-ended', 'licence-problem', 'owner-request', 'safety', 'other'])
    .nullable(),
  /** The last day of the licence, once that is close (FR-PHA-009, `P-34`). */
  licenceEndsOn: z.iso.date().nullable(),
  /** After how long a reservation that nobody has seen rings again (FR-NOT-016, `P-67`). */
  ringAgainMinutes: z.int().positive(),
})
export type PharmacyProfile = z.infer<typeof pharmacyProfile>

/** FR-PHA-020. Null means until resumed. */
export const pauseBody = z.strictObject({ minutes: z.literal([15, 30, 60]).nullable() })
export type PauseBody = z.infer<typeof pauseBody>
