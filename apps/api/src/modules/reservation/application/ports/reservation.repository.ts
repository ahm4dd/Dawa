import type { TakenOffer } from '@/modules/discovery/index.js'
import type { Reservation } from '@/modules/reservation/domain/aggregates/reservation.js'

export interface NewReservation {
  readonly requestId: string
  readonly patientId: string
  readonly pharmacyId: string
  readonly pickupCode: string
  readonly confirmBy: Date
  readonly paramVersion: number
  /** At least one. */
  readonly offers: readonly TakenOffer[]
}

/** Whose reservation it has to be. */
export type Owner = { readonly patientId: string } | { readonly pharmacyId: string }

/** `create`, `load` and `save` refuse to run outside a transaction. */
export abstract class ReservationRepository {
  /** Undefined if the pickup code is already in use at this pharmacy (INV-15). */
  abstract create(reservation: NewReservation): Promise<string | undefined>
  /** Whether one of them waits for the patient or has been collected (INV-04). */
  abstract isAnyHeld(requestLineIds: readonly string[]): Promise<boolean>
  /** How many wait for this patient or for a pharmacy, and still have time (FR-RES-012). */
  abstract countActive(patientId: string): Promise<number>
  /** Locks nothing: the request comes first (SAD §10.5). */
  abstract requestOf(reservationId: string, owner: Owner): Promise<string | undefined>
  /** What it holds. That never changes, so nothing is locked. */
  abstract medicinesOf(reservationId: string, owner: Owner): Promise<string[]>
  /** Locks it. Only for whoever holds the lock of its request, so better use `ReservationLock`. */
  abstract load(reservationId: string, owner: Owner): Promise<Reservation | undefined>
  abstract save(reservation: Reservation): Promise<void>
  /** Those that still wait, in the order of their requests (SAD §10.5). */
  abstract listOpenAt(
    pharmacyId: string,
  ): Promise<{ id: string; requestId: string; patientId: string }[]>
}
