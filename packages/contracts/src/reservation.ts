import { medicine } from './medicine.ts'
import { namedPharmacy, pharmacyDetails } from './pharmacy.ts'
import { lineIds, medicineId, MOST_LINES, packs } from './request.ts'
import { z } from './zod.ts'

/** Some or all of the medicines that one pharmacy has offered (FR-RES-001). */
export const reserveBody = z.strictObject({
  requestId: z.uuid(),
  /** In small letters, as in the name under which the page of the pharmacy listens. */
  pharmacyId: z.uuid().toLowerCase(),
  lineIds,
  /**
   * Where the offer is not what the patient asked for: what the pharmacist has chosen for a typed
   * name, or fewer packs. Exactly as the patient has read it. Without
   * this, or if the pharmacy has changed it since, nothing is reserved (FR-RES-003).
   */
  accepted: z
    .array(z.strictObject({ lineId: z.uuid(), medicineId, packs }))
    .max(MOST_LINES)
    .default([]),
})
export type ReserveBody = z.infer<typeof reserveBody>
/** Without `accepted` if there was nothing to accept. */
export type ReserveInput = z.input<typeof reserveBody>

/** One medicine of a reservation. */
const reservedMedicine = z.strictObject({
  medicine,
  packs,
  /** All packs were recalled when the patient came, so it stayed at the pharmacy (FR-ADM-044). */
  isKeptBack: z.boolean(),
})
export type ReservedMedicine = z.infer<typeof reservedMedicine>
const reservedMedicines = z.array(reservedMedicine).min(1)

/** Reservations that count. Those that ended without collection are in the list below. */
export const patientReservation = z.strictObject({
  id: z.uuid(),
  requestId: z.uuid(),
  /** Which medicines of the request it holds. */
  lineIds,
  /**
   * What it holds, in the order of `lineIds`: for a typed name, the medicine that the pharmacist has
   * chosen.
   */
  medicines: reservedMedicines,
  pharmacy: pharmacyDetails,
  state: z.enum(['pending', 'confirmed', 'collected']),
  /** Only while the reservation is confirmed (INV-15). */
  pickupCode: z.string().nullable(),
  reservedAt: z.iso.datetime(),
  /**
   * When it ends by itself: first the time to set it aside (FR-RES-010), then the time to collect it
   * (FR-RES-015). Null once it is collected.
   */
  endsAt: z.iso.datetime().nullable(),
  /** When the patient is reminded of that. Only once it is set aside (FR-RES-014). */
  remindAt: z.iso.datetime().nullable(),
  setAsideAt: z.iso.datetime().nullable(),
  collectedAt: z.iso.datetime().nullable(),
})
export const patientReservationList = z.array(patientReservation)
export type PatientReservation = z.infer<typeof patientReservation>

/**
 * `lapsed`: the pharmacy did not react in time (FR-RES-010). `expired`: the patient did not come in
 * time (FR-RES-015). `called-off`: the pharmacy had set it aside and cannot keep it (FR-RES-020). `refused`: the
 * pharmacist did not hand it over (DR-17). `stopped`: the pharmacy does not take part any more, so
 * nobody must go there (FR-ADM-004).
 */
const endedState = z.enum([
  'declined',
  'lapsed',
  'expired',
  'called-off',
  'refused',
  'cancelled',
  'stopped',
])

/** Its medicines are free again. Nobody says here why the pharmacist did not hand it over. */
export const patientEndedReservation = z.strictObject({
  id: z.uuid(),
  requestId: z.uuid(),
  lineIds,
  pharmacy: namedPharmacy,
  state: endedState,
  reservedAt: z.iso.datetime(),
  setAsideAt: z.iso.datetime().nullable(),
  endedAt: z.iso.datetime(),
})
export const patientEndedReservationList = z.array(patientEndedReservation)
export type PatientEndedReservation = z.infer<typeof patientEndedReservation>

/**
 * A medicine that the patient has collected lately, and of which all packs are recalled now
 * (FR-ADM-044). One line for each time.
 */
export const collectedRecall = z.strictObject({
  requestId: z.uuid(),
  medicine,
  pharmacy: namedPharmacy,
  collectedAt: z.iso.datetime(),
})
export const collectedRecalls = z.array(collectedRecall)
export type CollectedRecall = z.infer<typeof collectedRecall>

/** INV-03: strict, and without the code, because the patient has to bring it. */
export const pharmacyReservation = z.strictObject({
  id: z.uuid(),
  medicines: reservedMedicines,
  state: z.enum(['pending', 'confirmed']),
  reservedAt: z.iso.datetime(),
  /** When it ends by itself, as for the patient. */
  endsAt: z.iso.datetime().nullable(),
})
export const pharmacyReservationList = z.array(pharmacyReservation)
export type PharmacyReservation = z.infer<typeof pharmacyReservation>

/** What is over: handed over, or to be put back on the shelf. INV-03: strict. */
export const pharmacyEndedReservation = z.strictObject({
  id: z.uuid(),
  medicines: reservedMedicines,
  /** `not-taken`: the patient came and took nothing (FR-RES-023). */
  state: z.enum([...endedState.options, 'not-taken', 'collected']),
  endedAt: z.iso.datetime(),
})
export const pharmacyEndedReservationList = z.array(pharmacyEndedReservation)
export type PharmacyEndedReservation = z.infer<typeof pharmacyEndedReservation>

/** Why a pharmacy cannot hold it, or not any more (FR-RES-007, FR-RES-020). */
export const declineBody = z.strictObject({
  reason: z.enum(['out-of-stock', 'cannot-hold', 'other']),
})
export type DeclineBody = z.infer<typeof declineBody>

export const pickupBody = z.strictObject({ code: z.string().max(20) })
export type PickupBody = z.infer<typeof pickupBody>
/** Without the recalls that were checked, a recalled medicine is not handed over (FR-ADM-044). */
export const collectBody = z.strictObject({
  ...pickupBody.shape,
  checkedRecalls: z.array(z.uuid().toLowerCase()).max(100).default([]),
})
export type CollectBody = z.infer<typeof collectBody>
/** Why the pharmacist does not hand it over. Only a kind of reason, never a text (FR-RES-022). */
export const refuseBody = z.strictObject({
  ...pickupBody.shape,
  reason: z.enum(['prescription', 'clinical', 'other']),
})
export type RefuseBody = z.infer<typeof refuseBody>
export const pickup = z.strictObject({ reservationId: z.uuid(), medicines: reservedMedicines })
export type Pickup = z.infer<typeof pickup>

export const done = z.strictObject({ done: z.literal(true) })
export type Done = z.infer<typeof done>
