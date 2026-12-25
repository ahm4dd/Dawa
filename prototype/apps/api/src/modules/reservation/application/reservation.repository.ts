import type { Offer } from '@/modules/discovery/index.js'

export type ReservationState = 'PENDING_CONFIRMATION' | 'CONFIRMED' | 'COLLECTED'

export interface ReservedMedicine {
  readonly id: string
  readonly name: string
  readonly strength: string
  readonly form: 'tablet' | 'capsule' | 'inhaler' | 'pen' | 'sachet' | 'syrup'
}

export interface NewReservation {
  readonly requestId: string
  readonly patientId: string
  readonly pharmacyId: string
  readonly pickupCode: string
  readonly confirmBy: Date
}

export interface PatientReservationView {
  readonly id: string
  readonly requestId: string
  readonly pharmacy: { readonly id: string; readonly number: number }
  readonly state: ReservationState
  readonly pickupCode: string
}

export interface PharmacyReservationView {
  readonly id: string
  readonly medicine: ReservedMedicine
  readonly packs: number
  readonly state: 'PENDING_CONFIRMATION' | 'CONFIRMED'
  readonly reservedAt: Date
}

export abstract class ReservationRepository {
  /** Undefined if the pickup code is already in use at this pharmacy (INV-15). */
  abstract create(reservation: NewReservation): Promise<string | undefined>
  abstract addLines(reservationId: string, requestId: string, offers: Offer[]): Promise<void>
  abstract listForPatient(patientId: string): Promise<PatientReservationView[]>
  abstract listActiveForPharmacy(pharmacyId: string): Promise<PharmacyReservationView[]>
  abstract findByCode(
    pharmacyId: string,
    code: string,
  ): Promise<PharmacyReservationView | undefined>
  /** Both changes happen only from the right state, and return the patient to tell. */
  abstract confirm(
    pharmacyId: string,
    reservationId: string,
    at: Date,
    expiresAt: Date,
  ): Promise<string | undefined>
  abstract collect(
    pharmacyId: string,
    reservationId: string,
    code: string,
    at: Date,
  ): Promise<string | undefined>
}
