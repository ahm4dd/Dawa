import { medicine } from './medicine.ts'
import { pharmacyDetails, pharmacyRef } from './pharmacy.ts'
import { packs } from './request.ts'
import { z } from './zod.ts'

export const reserveBody = z.strictObject({ requestId: z.uuid(), pharmacyId: z.uuid() })
export type ReserveBody = z.infer<typeof reserveBody>

/** Reservations that count. Those that ended without collection are in the list below. */
export const patientReservation = z.strictObject({
  id: z.uuid(),
  requestId: z.uuid(),
  pharmacy: pharmacyDetails,
  state: z.enum(['pending', 'confirmed', 'collected']),
  /** Only while the reservation is confirmed (INV-15). */
  pickupCode: z.string().nullable(),
  reservedAt: z.iso.datetime(),
  setAsideAt: z.iso.datetime().nullable(),
  collectedAt: z.iso.datetime().nullable(),
})
export const patientReservationList = z.array(patientReservation)
export type PatientReservation = z.infer<typeof patientReservation>

/** `stopped`: the pharmacy does not take part any more, so nobody must go there (FR-ADM-004). */
const endedState = z.enum(['declined', 'cancelled', 'stopped'])

/** The pharmacy could not hold it or had to stop, or the patient cancelled. Its request can be reserved again. */
export const patientEndedReservation = z.strictObject({
  id: z.uuid(),
  requestId: z.uuid(),
  pharmacy: pharmacyRef,
  state: endedState,
  reservedAt: z.iso.datetime(),
  setAsideAt: z.iso.datetime().nullable(),
  endedAt: z.iso.datetime(),
})
export const patientEndedReservationList = z.array(patientEndedReservation)
export type PatientEndedReservation = z.infer<typeof patientEndedReservation>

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

/** What is over: handed over, or to be put back on the shelf. INV-03: strict. */
export const pharmacyEndedReservation = z.strictObject({
  id: z.uuid(),
  medicine,
  packs,
  state: z.enum([...endedState.options, 'collected']),
  endedAt: z.iso.datetime(),
})
export const pharmacyEndedReservationList = z.array(pharmacyEndedReservation)
export type PharmacyEndedReservation = z.infer<typeof pharmacyEndedReservation>

/** FR-RES-007. */
export const declineBody = z.strictObject({
  reason: z.enum(['out-of-stock', 'cannot-hold', 'other']),
})
export type DeclineBody = z.infer<typeof declineBody>

export const pickupBody = z.strictObject({ code: z.string().max(20) })
export type PickupBody = z.infer<typeof pickupBody>
export const pickup = z.strictObject({ reservationId: z.uuid(), medicine, packs })
export type Pickup = z.infer<typeof pickup>

export const done = z.strictObject({ done: z.literal(true) })
export type Done = z.infer<typeof done>
