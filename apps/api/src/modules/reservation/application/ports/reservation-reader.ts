/** Reservations that count. The others have ended without collection. */
export type LiveState = 'PENDING_CONFIRMATION' | 'CONFIRMED' | 'COLLECTED'
/** How it ended without collection, and at the pharmacy who ended it. */
export type Ending =
  | 'DECLINED'
  /** Nobody at the pharmacy set it aside in time. */
  | 'LAPSED'
  /** The patient did not come in time. */
  | 'EXPIRED'
  /** The patient, from the app. */
  | 'CANCELLED'
  /** The patient, at the counter. */
  | 'NOT_TAKEN'
  /** The pharmacy could not keep it. */
  | 'CALLED_OFF'
  /** The pharmacy does not take part any more. */
  | 'STOPPED'
  | 'NOT_DISPENSED'

/** One medicine of a reservation. */
export interface HeldMedicine {
  readonly medicineId: string
  readonly packs: number
  /** All packs were recalled when the patient came, so it stayed at the pharmacy (FR-ADM-044). */
  readonly isKeptBack: boolean
}

export interface PatientRow {
  readonly id: string
  readonly requestId: string
  readonly lineIds: readonly string[]
  /**
   * What it holds, in the order of `lineIds`. For a typed name, this is what the pharmacist has
   * chosen (FR-RES-003).
   */
  readonly medicines: readonly HeldMedicine[]
  readonly pharmacyId: string
  readonly state: LiveState
  readonly pickupCode: string
  readonly reservedAt: Date
  readonly endsAt: Date | null
  readonly remindAt: Date | null
  readonly setAsideAt: Date | null
  readonly collectedAt: Date | null
}

export interface ActiveRow {
  readonly id: string
  readonly medicines: readonly HeldMedicine[]
  readonly state: 'PENDING_CONFIRMATION' | 'CONFIRMED'
  readonly reservedAt: Date
  readonly endsAt: Date | null
}

export interface PatientEndedRow {
  readonly id: string
  readonly requestId: string
  readonly lineIds: readonly string[]
  readonly pharmacyId: string
  readonly ending: Ending
  readonly reservedAt: Date
  readonly setAsideAt: Date | null
  readonly endedAt: Date
}

export interface OverRow {
  readonly id: string
  readonly medicines: readonly HeldMedicine[]
  readonly ending: Ending | 'COLLECTED'
  readonly endedAt: Date
}

/** One whose time is over, and nobody has written that down yet. */
export interface OverdueRow {
  readonly id: string
  readonly requestId: string
  readonly pharmacyId: string
}

/** One medicine that a patient has collected. */
export interface CollectedRow extends Pick<PatientRow, 'requestId' | 'pharmacyId'> {
  readonly medicineId: string
  readonly collectedAt: Date
}

/** What people see of reservations. Nothing for a pharmacy has the patient, request or code (INV-03). */
export abstract class ReservationReader {
  abstract listForPatient(requestIds: readonly string[]): Promise<PatientRow[]>
  abstract listEndedForPatient(requestIds: readonly string[]): Promise<PatientEndedRow[]>
  /** The pharmacies where the patient has reserved in the last `days` days, the latest one first. */
  abstract pharmaciesOf(patientId: string, days: number): Promise<string[]>
  abstract listActiveForPharmacy(pharmacyId: string): Promise<ActiveRow[]>
  abstract listEndedForPharmacy(pharmacyId: string): Promise<OverRow[]>
  /** What the patient has collected in the last `days` days, the latest first. */
  abstract listCollected(patientId: string, days: number): Promise<CollectedRow[]>
  /** The pharmacies that hold this medicine for somebody now. */
  abstract pharmaciesHolding(medicineId: string): Promise<string[]>
  /** Until when this pharmacy holds it for somebody. Undefined if it does not. */
  abstract holdsUntil(medicineId: string, pharmacyId: string): Promise<Date | undefined>
  /** Until when it can be set aside, if nobody has decided yet. */
  abstract waitsUntil(id: string): Promise<Date | undefined>
  /** The longest overdue first. */
  abstract listOverdue(): Promise<OverdueRow[]>
  abstract findByCode(pharmacyId: string, code: string): Promise<ActiveRow | undefined>
}
