import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

export type ReservationState =
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'COLLECTED'
  | 'DECLINED'
  | 'CANCELLED_BY_PATIENT'
  | 'CANCELLED_BY_PHARMACY'
export type DeclineReason = 'OUT_OF_STOCK' | 'CANNOT_HOLD' | 'OTHER'

export interface StoredReservation {
  readonly id: string
  readonly requestId: string
  readonly patientId: string
  readonly pharmacyId: string
  readonly state: ReservationState
  readonly pickupCode: string
  /** Which medicines of the request it is about. */
  readonly lineIds: readonly string[]
}

/** What the database knows once the reservation is locked. */
export interface Facts {
  /** The time now, after waiting for the locks. */
  readonly at: Date
}

/** How long a pharmacy puts something aside, and where that comes from (INV-06). */
export interface HoldTime {
  readonly minutes: number
  readonly paramVersion: number
}

/** What each step writes down, always together with the state. */
export type Step =
  | {
      readonly state: 'CONFIRMED'
      readonly confirmedBy: string
      readonly confirmedAt: Date
      readonly expiresAt: Date
      readonly paramVersion: number
    }
  | {
      readonly state: 'DECLINED'
      readonly declinedBy: string
      readonly declineReason: DeclineReason
      readonly endedAt: Date
    }
  | { readonly state: 'COLLECTED'; readonly collectedBy: string; readonly collectedAt: Date }
  | { readonly state: 'CANCELLED_BY_PATIENT'; readonly endedAt: Date }
  | {
      readonly state: 'CANCELLED_BY_PHARMACY'
      readonly cancelReason: 'PHARMACY_INACTIVE'
      readonly endedAt: Date
    }

/**
 * What one patient reserves at one pharmacy, and the states it goes through (SRS §7.3.3). Its two
 * deadlines are stored, but nothing ends by them yet: that comes with the worker (SRS F.2).
 */
export class Reservation {
  readonly id: string
  readonly requestId: string
  readonly patientId: string
  readonly pharmacyId: string
  readonly lineIds: readonly string[]
  readonly #at: Date
  /** Nobody can read it from outside, so it cannot get into a log or to the pharmacy (INV-03). */
  readonly #pickupCode: string
  #stored: ReservationState
  #step: Step | undefined

  constructor(stored: StoredReservation, { at }: Facts) {
    this.id = stored.id
    this.requestId = stored.requestId
    this.patientId = stored.patientId
    this.pharmacyId = stored.pharmacyId
    this.lineIds = stored.lineIds
    this.#pickupCode = stored.pickupCode
    this.#stored = stored.state
    this.#at = at
  }

  get state(): ReservationState {
    return this.#step?.state ?? this.#stored
  }

  /** The pharmacy has put the medicines aside. Holding begins now, with the time in force now. */
  confirm(accountId: string, { minutes, paramVersion }: HoldTime): void {
    this.#assertIsWaiting()
    this.#step = {
      state: 'CONFIRMED',
      confirmedBy: accountId,
      confirmedAt: this.#at,
      expiresAt: minutesAfter(this.#at, minutes),
      paramVersion,
    }
  }

  /** The pharmacy cannot hold it (FR-RES-007). */
  decline(accountId: string, declineReason: DeclineReason): void {
    this.#assertIsWaiting()
    this.#step = {
      state: 'DECLINED',
      declinedBy: accountId,
      declineReason,
      endedAt: this.#at,
    }
  }

  /** The same answer for a wrong code and a wrong state, so nobody learns which one it was. */
  collect(accountId: string, code: string): void {
    if (this.state !== 'CONFIRMED' || code !== this.#pickupCode) throw codeUnknown()
    this.#step = { state: 'COLLECTED', collectedBy: accountId, collectedAt: this.#at }
  }

  /** The patient does not want it any more (FR-RES-017). */
  cancel(): void {
    if (!this.#isActive()) {
      throw new DomainError('wrong-state', 'This reservation has already ended')
    }
    this.#step = { state: 'CANCELLED_BY_PATIENT', endedAt: this.#at }
  }

  /** The pharmacy does not take part any more (INV-21). False if it has ended before. */
  stop(): boolean {
    if (!this.#isActive()) return false
    this.#step = {
      state: 'CANCELLED_BY_PHARMACY',
      cancelReason: 'PHARMACY_INACTIVE',
      endedAt: this.#at,
    }
    return true
  }

  /** What has to be stored, and the state that must still be there. */
  get changes(): { readonly from: ReservationState; readonly to: Step } | undefined {
    return this.#step && { from: this.#stored, to: this.#step }
  }

  /** For the repository. The next step counts from here. */
  markStored(): void {
    this.#stored = this.state
    this.#step = undefined
  }

  #isActive(): boolean {
    return this.state === 'PENDING_CONFIRMATION' || this.state === 'CONFIRMED'
  }

  #assertIsWaiting(): void {
    if (this.state !== 'PENDING_CONFIRMATION') throw notWaiting()
  }
}

/** Also for a reservation that does not exist here. */
export const notWaiting = (): DomainError =>
  new DomainError('wrong-state', 'This reservation is not waiting')
export const codeUnknown = (): DomainError =>
  new DomainError('code-unknown', 'This code cannot be used here')
