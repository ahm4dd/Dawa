import { DomainError } from '@/shared-kernel/domain-error.js'

/** HOLDING: the time is over, but a reservation still waits for its patient. */
export type RequestState = 'DRAFT' | 'OPEN' | 'SATISFIED' | 'HOLDING' | 'CLOSED' | 'EXPIRED'
export type AnswerStatus = 'AVAILABLE' | 'UNAVAILABLE'

export interface WantedMedicine {
  readonly medicineId: string
  readonly packs: number
}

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
  if (new Set(wanted.map(({ medicineId }) => medicineId)).size < wanted.length) {
    throw new DomainError('medicine-twice', 'The same medicine is in the request twice')
  }
}

/** `inTime` is false once the time to answer is over, also if the patient got more time. */
interface Asked {
  readonly state: RequestState
  readonly inTime: boolean
}

/** FR-REQ-044: a request that is reserved elsewhere still accepts answers, so nobody can tell. */
export function assertAcceptsAnswers({ state, inTime }: Asked): void {
  if (!inTime || (state !== 'OPEN' && state !== 'SATISFIED')) {
    throw new DomainError('wrong-state', 'The request is not open')
  }
}

/**
 * One command answers for every medicine of the request. So nobody sees half of an answer, and two
 * members of staff cannot mix theirs.
 */
export function assertAnswersAll(
  lineIds: readonly string[],
  answered: readonly { readonly lineId: string }[],
): void {
  const given = new Set(answered.map(({ lineId }) => lineId))
  const isComplete =
    answered.length === lineIds.length && lineIds.every((lineId) => given.has(lineId))
  if (!isComplete) {
    throw new DomainError('request-invalid', 'Every medicine of the request needs one answer')
  }
}

/**
 * INV-07. `isHeldHere`: this pharmacy has promised the medicine to the patient. The reason is the
 * same for every case, because it must not say that another pharmacy has a reservation (FR-REQ-043).
 */
export function assertAnswerCanChange({
  state,
  inTime,
  isHeldHere,
}: Asked & { readonly isHeldHere: boolean }): void {
  if (!inTime || state !== 'OPEN' || isHeldHere)
    throw new DomainError('wrong-state', 'This answer cannot change now')
}

/**
 * Reserving (FR-REQ-044) and closing (FR-REQ-040, reduced) need a request with a medicine that
 * nobody holds yet.
 */
export function assertHasFreeMedicine(state: RequestState): void {
  if (state === 'SATISFIED' || state === 'HOLDING') {
    throw new DomainError('already-reserved', 'Every medicine of this request is reserved')
  }
  if (state !== 'OPEN') throw new DomainError('wrong-state', 'The request is not open')
}
