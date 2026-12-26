import type { Form } from '@/modules/catalogue/index.js'
import type { Offer } from '@/modules/discovery/index.js'
import type { KnownPharmacy, PharmacyCard } from '@/modules/pharmacy/index.js'
import type { Member } from '@/shared-kernel/actor.js'

/** Reservations that count. The others have ended without collection. */
export type LiveState = 'PENDING_CONFIRMATION' | 'CONFIRMED' | 'COLLECTED'
export type EndedState = 'DECLINED' | 'CANCELLED_BY_PATIENT' | 'CANCELLED_BY_PHARMACY'
export type DeclineReason = 'OUT_OF_STOCK' | 'CANNOT_HOLD' | 'OTHER'

export interface ReservedMedicine {
  readonly id: string
  readonly name: string
  readonly strength: string
  readonly form: Form
  /** Empty if the source does not say. */
  readonly officialForm: string
  readonly route: string
}

export interface NewReservation {
  readonly requestId: string
  readonly patientId: string
  readonly pharmacyId: string
  readonly pickupCode: string
  readonly confirmBy: Date
}

export interface PatientReservationView<Card = PharmacyCard> {
  readonly id: string
  readonly requestId: string
  readonly pharmacy: Card
  readonly state: LiveState
  readonly pickupCode: string
  readonly reservedAt: Date
  readonly setAsideAt: Date | null
  readonly collectedAt: Date | null
}

export interface PharmacyReservationView {
  readonly id: string
  readonly medicine: ReservedMedicine
  readonly packs: number
  readonly state: 'PENDING_CONFIRMATION' | 'CONFIRMED'
  readonly reservedAt: Date
}

export interface PatientEndedView {
  readonly id: string
  readonly requestId: string
  readonly pharmacy: KnownPharmacy
  readonly state: EndedState
  readonly reservedAt: Date
  readonly setAsideAt: Date | null
  readonly endedAt: Date
}

export interface PharmacyEndedView {
  readonly id: string
  readonly medicine: ReservedMedicine
  readonly packs: number
  readonly state: EndedState | 'COLLECTED'
  readonly endedAt: Date
}

/** Whose reservation it has to be. */
export type Owner = { readonly patientId: string } | { readonly pharmacyId: string }

export abstract class ReservationRepository {
  /** Undefined if the pickup code is already in use at this pharmacy (INV-15). */
  abstract create(reservation: NewReservation): Promise<string | undefined>
  abstract addLines(reservationId: string, requestId: string, offers: Offer[]): Promise<void>
  abstract listForPatient(patientId: string): Promise<PatientReservationView[]>
  abstract listActiveForPharmacy(pharmacyId: string): Promise<PharmacyReservationView[]>
  abstract listEndedForPatient(patientId: string): Promise<PatientEndedView[]>
  abstract listEndedForPharmacy(pharmacyId: string): Promise<PharmacyEndedView[]>
  abstract requestOf(reservationId: string, owner: Owner): Promise<string | undefined>
  abstract findByCode(
    pharmacyId: string,
    code: string,
  ): Promise<PharmacyReservationView | undefined>
  /** All changes happen only from the right state, and return whom to tell. */
  abstract confirm(
    member: Member,
    reservationId: string,
    at: Date,
    expiresAt: Date,
  ): Promise<string | undefined>
  abstract collect(
    member: Member,
    reservationId: string,
    code: string,
    at: Date,
  ): Promise<string | undefined>
  abstract decline(
    member: Member,
    reservationId: string,
    reason: DeclineReason,
    at: Date,
  ): Promise<string | undefined>
  /** Those that still wait, in the order of their requests (SAD §10.5). */
  abstract listOpenAt(pharmacyId: string): Promise<{ id: string; requestId: string }[]>
  /** The pharmacy does not take part any more. Undefined if it has ended in the meantime. */
  abstract stop(reservationId: string, at: Date): Promise<string | undefined>
  /** Returns the pharmacy. */
  abstract cancel(patientId: string, reservationId: string, at: Date): Promise<string | undefined>
}
