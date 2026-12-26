import { DomainError } from '@/shared-kernel/domain-error.js'

export type RequestState = 'DRAFT' | 'OPEN' | 'SATISFIED' | 'CLOSED'
export type AnswerStatus = 'AVAILABLE' | 'UNAVAILABLE'

/** P-11: the patient never sees more, so nobody can collect a list of holders (INV-11). */
export const MAX_VISIBLE_OFFERS = 5

/** FR-REQ-044: a request that is reserved elsewhere still accepts answers, so nobody can tell. */
export function assertAcceptsAnswers(state: RequestState): void {
  if (state !== 'OPEN' && state !== 'SATISFIED') {
    throw new DomainError('wrong-state', 'The request is not open')
  }
}

/**
 * INV-07. A reservation at this pharmacy also makes the request SATISFIED, because a request
 * has one medicine. The message is the same for every reason, so that it does not name one.
 */
export function assertAnswerCanChange(state: RequestState): void {
  if (state !== 'OPEN') throw new DomainError('wrong-state', 'This answer cannot change now')
}

/** Reserving (FR-REQ-044) and closing (FR-REQ-040, reduced) both need a request without a holder. */
export function assertNothingReserved(state: RequestState): void {
  if (state === 'SATISFIED') {
    throw new DomainError('already-reserved', 'This request already has a reservation')
  }
  if (state !== 'OPEN') throw new DomainError('wrong-state', 'The request is not open')
}
