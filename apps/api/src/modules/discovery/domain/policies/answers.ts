import { DomainError } from '@/shared-kernel/domain-error.js'

import type { RequestState } from '@/modules/discovery/domain/aggregates/request.js'

/**
 * For a medicine of the list, `PARTIAL` is "we have it, but fewer packs than you asked for".
 * For a typed name: `ALTERNATIVE` is the medicine of the list that the pharmacist takes it for,
 * `UNLISTED` is "we have it, but it is not in the list", and `NOT_ASKABLE` "cannot be asked for here".
 */
export type AnswerStatus =
  | 'AVAILABLE'
  | 'PARTIAL'
  | 'ALTERNATIVE'
  | 'UNLISTED'
  | 'UNAVAILABLE'
  | 'NOT_ASKABLE'

/** What a pharmacy says about one medicine of a request. */
export type LineAnswer =
  | { readonly status: Exclude<AnswerStatus, 'PARTIAL' | 'ALTERNATIVE'> }
  | { readonly status: 'PARTIAL'; readonly packs: number }
  | { readonly status: 'ALTERNATIVE'; readonly medicineId: string; readonly packs: number }

/** BR-01: something can be reserved with it. */
export const isPositive = (status: AnswerStatus): boolean =>
  status === 'AVAILABLE' || status === 'PARTIAL' || status === 'ALTERNATIVE'

export type GoodNews = 'AVAILABLE' | 'PARTIAL' | 'ALTERNATIVE' | 'UNLISTED'

/** The patient hears of it, and it names the pharmacy (FR-RSP-009, FR-RSP-014). */
export const isGoodNews = (status: AnswerStatus): status is GoodNews =>
  isPositive(status) || status === 'UNLISTED'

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

interface AskedLine {
  /** Null for a typed name. */
  readonly medicineId: string | null
  readonly packs: number
}

function fits({ medicineId, packs }: AskedLine, answer: LineAnswer): boolean {
  const isTyped = medicineId === null
  switch (answer.status) {
    case 'UNAVAILABLE':
      return true
    case 'AVAILABLE':
      return !isTyped
    case 'PARTIAL':
      return !isTyped && answer.packs < packs
    case 'ALTERNATIVE':
      return isTyped && answer.packs <= packs
    case 'UNLISTED':
    case 'NOT_ASKABLE':
      return isTyped
  }
}

/** FR-RSP-002, FR-RSP-014: which answers fit a medicine of the list, and which a typed name. */
export function assertAnswerFits(asked: AskedLine, answer: LineAnswer): void {
  if (!fits(asked, answer))
    throw new DomainError('request-invalid', 'This answer does not fit the medicine')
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
