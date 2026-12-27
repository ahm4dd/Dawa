import { DomainError } from '@/shared-kernel/domain-error.js'

import type { RequestState } from '@/modules/discovery/domain/aggregates/request.js'

export type AnswerStatus = 'AVAILABLE' | 'UNAVAILABLE'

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
