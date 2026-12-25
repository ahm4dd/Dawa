import { DomainError } from '@/shared-kernel/domain-error.js'

export type RequestState = 'DRAFT' | 'OPEN' | 'SATISFIED'
export type AnswerStatus = 'AVAILABLE' | 'UNAVAILABLE'

/** P-11: the patient never sees more, so nobody can collect a list of holders (INV-11). */
export const MAX_VISIBLE_OFFERS = 5

/** FR-REQ-044: a request that is reserved elsewhere still accepts answers, so nobody can tell. */
export function assertAcceptsAnswers(state: RequestState): void {
  if (state === 'DRAFT') throw new DomainError('wrong-state', 'The request is not open')
}

/** FR-REQ-044: only an open request can be reserved. */
export function assertCanBeReserved(state: RequestState): void {
  if (state === 'SATISFIED') {
    throw new DomainError('already-reserved', 'This request already has a reservation')
  }
  if (state !== 'OPEN') throw new DomainError('wrong-state', 'The request is not open')
}
