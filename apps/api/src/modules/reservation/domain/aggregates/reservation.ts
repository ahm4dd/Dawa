import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

export type ReservationState =
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'COLLECTED'
  | 'DECLINED'
  | 'LAPSED'
  | 'EXPIRED'
  | 'NOT_DISPENSED'
  | 'CANCELLED_BY_PATIENT'
  | 'CANCELLED_BY_PHARMACY'
/** Why a pharmacy cannot hold it: before it was set aside, or after. */
export type DeclineReason = 'OUT_OF_STOCK' | 'CANNOT_HOLD' | 'OTHER'
/** Why a pharmacist does not hand it over (DR-17). */
export type RefusalReason = 'PRESCRIPTION' | 'CLINICAL' | 'OTHER'

export interface StoredReservation {
  readonly id: string
  readonly requestId: string
  readonly patientId: string
  readonly pharmacyId: string
  readonly state: ReservationState
  readonly pickupCode: string
  /** Which medicines of the request it is about. */
  readonly lineIds: readonly string[]
  /** What it holds. Two lines can hold the same medicine. */
  readonly medicineIds: readonly string[]
}

/** What the database knows once the reservation is locked. */
export interface Facts {
  /** The time now, after waiting for the locks. */
  readonly at: Date
  /** When it ends by itself. Null once it is over. */
  readonly endsAt: Date | null
  /** Whether that time has passed. The database compares, as its trigger does (NFR-PERF-06). */
  readonly isOver: boolean
}

/** How long a pharmacy puts something aside, and where that comes from (INV-06). */
export interface HoldTime {
  readonly minutes: number
  /** So long before the end, the patient is reminded (FR-RES-014). */
  readonly reminderMinutes: number
  readonly paramVersion: number
}

/** What somebody at the counter has to know of a recall (FR-ADM-044). */
export interface RecallInForce {
  readonly id: string
  readonly medicineId: string
  /** Of every brand and batch, so there is no pack to hand over. */
  readonly isWhole: boolean
}

/** What each step writes down, always together with the state. */
export type Step =
  | {
      readonly state: 'CONFIRMED'
      readonly confirmedBy: string
      readonly confirmedAt: Date
      readonly expiresAt: Date
      readonly remindAt: Date
      readonly paramVersion: number
    }
  | {
      readonly state: 'DECLINED'
      readonly declinedBy: string
      readonly declineReason: DeclineReason
      readonly endedAt: Date
    }
  | { readonly state: 'LAPSED' | 'EXPIRED'; readonly endedAt: Date }
  | {
      readonly state: 'COLLECTED'
      readonly collectedBy: string
      readonly collectedAt: Date
      readonly checkedRecalls: readonly string[]
      /** Recalled entirely, so they stay at the pharmacy and the patient gets the others (CR-40). */
      readonly keptBack: readonly string[]
    }
  | {
      readonly state: 'CANCELLED_BY_PATIENT'
      /** The member who recorded that the patient took nothing. */
      readonly endedBy?: string
      readonly endedAt: Date
    }
  | {
      readonly state: 'CANCELLED_BY_PHARMACY'
      readonly cancelReason: 'PHARMACY_INACTIVE'
      readonly endedAt: Date
    }
  | {
      readonly state: 'CANCELLED_BY_PHARMACY'
      readonly cancelReason: DeclineReason
      readonly endedBy: string
      readonly endedAt: Date
    }
  | {
      readonly state: 'NOT_DISPENSED'
      readonly refusalReason: RefusalReason
      readonly endedBy: string
      readonly endedAt: Date
    }

/**
 * What one patient reserves at one pharmacy, and the states it goes through (SRS §7.3.3). After a
 * deadline nothing else can happen to it than its end, however late the clock comes (NFR-PERF-06).
 */
export class Reservation {
  readonly id: string
  readonly requestId: string
  readonly patientId: string
  readonly pharmacyId: string
  readonly lineIds: readonly string[]
  readonly #medicineIds: readonly string[]
  readonly #facts: Facts
  /** Nobody can read it from outside, so it cannot get into a log or to the pharmacy (INV-03). */
  readonly #pickupCode: string
  #stored: ReservationState
  #step: Step | undefined

  constructor(stored: StoredReservation, facts: Facts) {
    this.id = stored.id
    this.requestId = stored.requestId
    this.patientId = stored.patientId
    this.pharmacyId = stored.pharmacyId
    this.lineIds = stored.lineIds
    this.#medicineIds = stored.medicineIds
    this.#pickupCode = stored.pickupCode
    this.#stored = stored.state
    this.#facts = facts
  }

  get state(): ReservationState {
    return this.#step?.state ?? this.#stored
  }

  /** The pharmacy has put the medicines aside. Holding begins now, with the time in force now. */
  confirm(accountId: string, { minutes, reminderMinutes, paramVersion }: HoldTime): void {
    this.#assertIsWaiting()
    const { at } = this.#facts
    const expiresAt = minutesAfter(at, minutes)
    this.#step = {
      state: 'CONFIRMED',
      confirmedBy: accountId,
      confirmedAt: at,
      expiresAt,
      remindAt: minutesAfter(expiresAt, -reminderMinutes),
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
      endedAt: this.#facts.at,
    }
  }

  /**
   * The same answer for a wrong code and a wrong state, so nobody learns which one it was. Whoever
   * hands it over has checked the packs for exactly the recalls in force (FR-ADM-044): one that has
   * ended in between would say that a medicine stays, and the patient has it.
   */
  collect(
    accountId: string,
    code: string,
    { inForce, checked }: { inForce: readonly RecallInForce[]; checked: readonly string[] },
  ): void {
    this.#assertIsAtCounter(code)
    const ids = new Set(inForce.map(({ id }) => id))
    if (ids.symmetricDifference(new Set(checked)).size > 0) {
      throw new DomainError(
        'recall-unchecked',
        'Somebody has to check the packs for a recall first',
      )
    }
    const keptBack = new Set(inForce.flatMap((each) => (each.isWhole ? [each.medicineId] : [])))
    if (this.#medicineIds.every((medicineId) => keptBack.has(medicineId))) {
      throw new DomainError('all-recalled', 'All packs of these medicines are recalled')
    }
    this.#step = {
      state: 'COLLECTED',
      collectedBy: accountId,
      collectedAt: this.#facts.at,
      checkedRecalls: [...ids],
      keptBack: [...keptBack],
    }
  }

  /** The pharmacist decides not to hand it over (DR-17, FR-RES-022). Nobody is blamed for it. */
  refuse(accountId: string, code: string, refusalReason: RefusalReason): void {
    this.#assertIsAtCounter(code)
    this.#step = {
      state: 'NOT_DISPENSED',
      refusalReason,
      endedBy: accountId,
      endedAt: this.#facts.at,
    }
  }

  /** The patient has come, and takes nothing (FR-RES-023). */
  leave(accountId: string, code: string): void {
    this.#assertIsAtCounter(code)
    this.#step = { state: 'CANCELLED_BY_PATIENT', endedBy: accountId, endedAt: this.#facts.at }
  }

  /**
   * The pharmacy has set it aside and cannot keep it after all (FR-RES-020). This breaks a promise
   * (BR-02), and the patient may be on the way.
   */
  callOff(accountId: string, cancelReason: DeclineReason): void {
    if (this.state !== 'CONFIRMED' || this.#facts.isOver) {
      throw new DomainError('wrong-state', 'This reservation is not set aside')
    }
    this.#step = {
      state: 'CANCELLED_BY_PHARMACY',
      cancelReason,
      endedBy: accountId,
      endedAt: this.#facts.at,
    }
  }

  /** The patient does not want it any more (FR-RES-017). */
  cancel(): void {
    if (!this.#isActive() || this.#facts.isOver) {
      throw new DomainError('wrong-state', 'This reservation has already ended')
    }
    this.#step = { state: 'CANCELLED_BY_PATIENT', endedAt: this.#facts.at }
  }

  /**
   * Nobody at the pharmacy has set it aside (FR-RES-010), or the patient has not come (FR-RES-015). It
   * ends as if at its own time, however late this is noticed. False if it has time or has ended.
   */
  endIfOver(): boolean {
    const { isOver, endsAt } = this.#facts
    if (!this.#isActive() || !isOver || !endsAt) return false
    this.#step = {
      state: this.state === 'CONFIRMED' ? 'EXPIRED' : 'LAPSED',
      endedAt: endsAt,
    }
    return true
  }

  /** The pharmacy does not take part any more (INV-21). False if it has ended before. */
  stop(): boolean {
    if (this.endIfOver()) return true
    if (!this.#isActive()) return false
    this.#step = {
      state: 'CANCELLED_BY_PHARMACY',
      cancelReason: 'PHARMACY_INACTIVE',
      endedAt: this.#facts.at,
    }
    return true
  }

  /** When it has ended, in the step that is not stored yet. */
  get endedAt(): Date | undefined {
    return this.#step && 'endedAt' in this.#step ? this.#step.endedAt : undefined
  }

  /** It ended because of the pharmacy, so the patient gets more time (FR-REQ-045). */
  get isFailureOfPharmacy(): boolean {
    return ['DECLINED', 'LAPSED', 'CANCELLED_BY_PHARMACY'].includes(this.state)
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

  /** The code shows that the patient is there. */
  #assertIsAtCounter(code: string): void {
    const isThere = this.state === 'CONFIRMED' && !this.#facts.isOver
    if (!isThere || code !== this.#pickupCode) throw codeUnknown()
  }

  #assertIsWaiting(): void {
    if (this.state !== 'PENDING_CONFIRMATION' || this.#facts.isOver) throw notWaiting()
  }
}

/** Also for a reservation that does not exist here. */
export const notWaiting = (): DomainError =>
  new DomainError('wrong-state', 'This reservation is not waiting')
export const codeUnknown = (): DomainError =>
  new DomainError('code-unknown', 'This code cannot be used here')
