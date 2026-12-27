import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type { TypedName } from '@/modules/discovery/domain/policies/typed-name.js'

/** HOLDING: the time is over, but a reservation still waits for its patient. */
export type RequestState = 'DRAFT' | 'OPEN' | 'SATISFIED' | 'HOLDING' | 'CLOSED' | 'EXPIRED'

/** A medicine of the list, or one that the patient has typed (FR-REQ-002). */
export type WantedMedicine = { readonly packs: number } & (
  | { readonly medicineId: string }
  | { readonly typed: TypedName }
)

interface Limits {
  /** P-05. */
  readonly lines: number
  /** P-23. */
  readonly packs: number
}

/** FR-REQ-001, 002, 003: what one request may contain. */
export function assertCanBeAsked(wanted: readonly WantedMedicine[], limits: Limits): void {
  if (wanted.length === 0) {
    throw new DomainError('request-invalid', 'A request needs at least one medicine')
  }
  if (wanted.length > limits.lines) {
    throw new DomainError('too-many-medicines', `At most ${limits.lines} medicines`)
  }
  if (wanted.some(({ packs }) => packs > limits.packs)) {
    throw new DomainError('too-many-packs', `At most ${limits.packs} packs`)
  }
  // Two typed names are compared by the database, which knows what counts as the same letter.
  const listed = wanted.flatMap((each) => ('medicineId' in each ? [each.medicineId] : []))
  if (new Set(listed).size < listed.length) {
    throw new DomainError('medicine-twice', 'The same medicine is in the request twice')
  }
}

/** What can change in the life of a request. */
interface Changeable {
  readonly state: RequestState
  readonly closedByPatient: boolean
  /** The patient can reserve until then. A draft has none. */
  readonly expiresAt: Date | null
  /** How often the patient got more time. */
  readonly reopened: number
}

export interface StoredRequest extends Changeable {
  readonly id: string
  readonly patientId: string
  /** The parameters that its fixed limits and times come from (INV-06). */
  readonly paramVersion: number
}

/** What the database knows once the request is locked. Nobody else can change it then. */
export interface Facts {
  /**
   * Whether its time is over. The database compares: a `Date` has only milliseconds, and the
   * trigger of INV-08 would sometimes disagree.
   */
  readonly isOver: boolean
  /** The time now, after waiting for the lock. */
  readonly at: Date
  /** Nobody holds or has collected one of the medicines. */
  readonly hasFreeMedicine: boolean
  /** One of its reservations is still pending or confirmed. */
  readonly hasActiveReservation: boolean
  /** It has or had a reservation, however that ended. */
  readonly wasReserved: boolean
}

export interface Changes {
  /** What must still be stored, or somebody has changed it without the lock. */
  readonly from: Pick<Changeable, 'state' | 'reopened'>
  readonly to: Partial<Changeable>
}

/**
 * A patient's request and the states it goes through (SRS §7.3.1). The answers are not in here:
 * pharmacies answer at the same time, and must not wait for each other.
 */
export class Request {
  readonly id: string
  readonly patientId: string
  readonly paramVersion: number
  readonly #facts: Facts
  #isOver: boolean
  #stored: Changeable
  #now: Changeable

  constructor({ id, patientId, paramVersion, ...changeable }: StoredRequest, facts: Facts) {
    this.id = id
    this.patientId = patientId
    this.paramVersion = paramVersion
    this.#facts = facts
    this.#isOver = facts.isOver
    this.#stored = changeable
    this.#now = changeable
  }

  get state(): RequestState {
    return this.#now.state
  }

  /**
   * Reserving (FR-REQ-044) and closing (FR-REQ-040, reduced) need a request with a medicine that
   * nobody holds yet. It asks for the state: one that is over can have free medicines too.
   */
  assertHasFreeMedicine(): void {
    if (this.state === 'SATISFIED' || this.state === 'HOLDING') {
      throw new DomainError('already-reserved', 'Every medicine of this request is reserved')
    }
    if (this.state !== 'OPEN') throw new DomainError('wrong-state', 'The request is not open')
  }

  /** The patient does not need the rest any more. What is reserved stays reserved. */
  close(): void {
    this.assertHasFreeMedicine()
    this.#change({ state: 'CLOSED', closedByPatient: true })
  }

  /** FR-REQ-042. The same as `discovery.state_now` in the database. */
  endIfOver(): void {
    if (!this.#hasTime() || !this.#isOver) return
    const { hasActiveReservation, wasReserved } = this.#facts
    this.#change({ state: hasActiveReservation ? 'HOLDING' : wasReserved ? 'CLOSED' : 'EXPIRED' })
  }

  /**
   * Something was reserved, given back or collected, and the state follows from that (FR-REQ-041,
   * FR-REQ-042). The same as `discovery.settled_state` in the database.
   */
  settle(): void {
    if (this.state === 'HOLDING' && !this.#facts.hasActiveReservation) {
      this.#change({ state: 'CLOSED' })
    } else if (this.#hasTime() && this.#isOver) {
      this.endIfOver()
    } else if (this.#hasTime()) {
      this.#change({ state: this.#facts.hasFreeMedicine ? 'OPEN' : 'SATISFIED' })
    }
  }

  /**
   * The pharmacy has failed the patient, so there is more time to choose another one (FR-REQ-045),
   * but not more than `most` times. It counts from `since`: if that was noticed much later, for example
   * after a night without a server, nobody waits for it any more.
   */
  openAgain(minutes: number, most: number, since = this.#facts.at): void {
    const { expiresAt, reopened } = this.#now
    const until = minutesAfter(since, minutes)
    const isTooLate = reaches(this.#facts.at, until)
    const isShort = this.state === 'HOLDING' || (this.#hasTime() && !reaches(expiresAt, until))
    // Whoever has that much time anyway has not used up one of the times.
    if (isTooLate || !isShort || reopened >= most) {
      this.settle()
      return
    }
    this.#change({
      state: 'OPEN',
      expiresAt: reaches(expiresAt, until) ? expiresAt : until,
      reopened: reopened + 1,
    })
    this.#isOver = false
  }

  /** What has to be stored. Undefined if everything is as it was. */
  get changes(): Changes | undefined {
    const [stored, now] = [this.#stored, this.#now]
    const to = {
      ...(now.state !== stored.state && { state: now.state }),
      ...(now.closedByPatient !== stored.closedByPatient && {
        closedByPatient: now.closedByPatient,
      }),
      ...(now.expiresAt !== stored.expiresAt && { expiresAt: now.expiresAt }),
      ...(now.reopened !== stored.reopened && { reopened: now.reopened }),
    }
    if (Object.keys(to).length === 0) return undefined
    return { from: { state: stored.state, reopened: stored.reopened }, to }
  }

  /** For the repository. The next changes count from here. */
  markStored(): void {
    this.#stored = this.#now
  }

  #hasTime(): boolean {
    return this.state === 'OPEN' || this.state === 'SATISFIED'
  }

  #change(to: Partial<Changeable>): void {
    this.#now = { ...this.#now, ...to }
  }
}

const reaches = (one: Date | null, two: Date): boolean =>
  one !== null && one.getTime() >= two.getTime()
