/** Reservations that count. The others have ended without collection. */
export type LiveState = 'PENDING_CONFIRMATION' | 'CONFIRMED' | 'COLLECTED'
export type EndedState = 'DECLINED' | 'CANCELLED_BY_PATIENT' | 'CANCELLED_BY_PHARMACY'

/** One medicine of a reservation. */
export interface HeldMedicine {
  readonly medicineId: string
  readonly packs: number
}

export interface PatientRow {
  readonly id: string
  readonly requestId: string
  readonly lineIds: readonly string[]
  /** What it holds. For a typed name, this is what the pharmacist has chosen (FR-RES-003). */
  readonly medicines: readonly HeldMedicine[]
  readonly pharmacyId: string
  readonly state: LiveState
  readonly pickupCode: string
  readonly reservedAt: Date
  readonly setAsideAt: Date | null
  readonly collectedAt: Date | null
}

export interface ActiveRow {
  readonly id: string
  readonly medicines: readonly HeldMedicine[]
  readonly state: 'PENDING_CONFIRMATION' | 'CONFIRMED'
  readonly reservedAt: Date
}

export interface PatientEndedRow {
  readonly id: string
  readonly requestId: string
  readonly lineIds: readonly string[]
  readonly pharmacyId: string
  readonly state: EndedState
  readonly reservedAt: Date
  readonly setAsideAt: Date | null
  readonly endedAt: Date
}

export interface OverRow {
  readonly id: string
  readonly medicines: readonly HeldMedicine[]
  readonly state: EndedState | 'COLLECTED'
  readonly endedAt: Date
}

/** What people see of reservations. Nothing for a pharmacy has the patient, request or code (INV-03). */
export abstract class ReservationReader {
  abstract listForPatient(requestIds: readonly string[]): Promise<PatientRow[]>
  abstract listEndedForPatient(requestIds: readonly string[]): Promise<PatientEndedRow[]>
  abstract listActiveForPharmacy(pharmacyId: string): Promise<ActiveRow[]>
  abstract listEndedForPharmacy(pharmacyId: string): Promise<OverRow[]>
  abstract findByCode(pharmacyId: string, code: string): Promise<ActiveRow | undefined>
}
