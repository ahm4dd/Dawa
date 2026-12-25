import { medicine } from './medicine.ts'
import { packs, pharmacyRef } from './request.ts'
import { z } from './zod.ts'

export const reserveBody = z.strictObject({ requestId: z.uuid(), pharmacyId: z.uuid() })
export type ReserveBody = z.infer<typeof reserveBody>

export const patientReservation = z.strictObject({
  id: z.uuid(),
  requestId: z.uuid(),
  pharmacy: pharmacyRef,
  state: z.enum(['pending', 'confirmed', 'collected']),
  /** Only while the reservation is confirmed (INV-15). */
  pickupCode: z.string().nullable(),
})
export const patientReservationList = z.array(patientReservation)
export type PatientReservation = z.infer<typeof patientReservation>

/** INV-03: strict, and without the code, because the patient has to bring it. */
export const pharmacyReservation = z.strictObject({
  id: z.uuid(),
  medicine,
  packs,
  state: z.enum(['pending', 'confirmed']),
  reservedAt: z.iso.datetime(),
})
export const pharmacyReservationList = z.array(pharmacyReservation)
export type PharmacyReservation = z.infer<typeof pharmacyReservation>

export const pickupBody = z.strictObject({ code: z.string().max(20) })
export type PickupBody = z.infer<typeof pickupBody>
export const pickup = z.strictObject({ reservationId: z.uuid(), medicine, packs })
export type Pickup = z.infer<typeof pickup>

export const done = z.strictObject({ done: z.literal(true) })
export type Done = z.infer<typeof done>
