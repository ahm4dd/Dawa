import { DomainError } from '@/shared-kernel/domain-error.js'

/** HOLDING: the time is over, but a reservation still waits for its patient. */
export type RequestState = 'DRAFT' | 'OPEN' | 'SATISFIED' | 'HOLDING' | 'CLOSED' | 'EXPIRED'
export type AnswerStatus = 'AVAILABLE' | 'UNAVAILABLE'

/** P-11: the patient never sees more, so nobody can collect a list of holders (INV-11). */
export const MAX_VISIBLE_OFFERS = 5

interface PositiveAnswer {
  readonly withdrawnAt: Date | null
}

/**
 * The answers taken back that the patient had seen. An answer is seen as soon as fewer than
 * `MAX_VISIBLE_OFFERS` older ones stand before it, and they can only become fewer. So the last
 * moment decides. The others say that somebody had the medicine whom the patient never saw (INV-11).
 *
 * A pharmacy that was suspended still counts here, although its offer is hidden. So in rare cases
 * the patient is not told about an answer that was taken back, but never about one too many.
 */
export function seenAndWithdrawn<Answer extends PositiveAnswer>(
  oldestFirst: readonly Answer[],
): (Answer & { readonly withdrawnAt: Date })[] {
  return oldestFirst.flatMap((answer, index) => {
    const { withdrawnAt } = answer
    if (!withdrawnAt) return []
    const before = oldestFirst
      .slice(0, index)
      .filter((older) => !older.withdrawnAt || older.withdrawnAt >= withdrawnAt)
    return before.length < MAX_VISIBLE_OFFERS ? [{ ...answer, withdrawnAt }] : []
  })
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
 * INV-07. A reservation at this pharmacy also makes the request SATISFIED, because a request
 * has one medicine. The message is the same for every reason, so that it does not name one.
 */
export function assertAnswerCanChange({ state, inTime }: Asked): void {
  if (!inTime || state !== 'OPEN')
    throw new DomainError('wrong-state', 'This answer cannot change now')
}

/** Reserving (FR-REQ-044) and closing (FR-REQ-040, reduced) both need a request without a holder. */
export function assertNothingReserved(state: RequestState): void {
  if (state === 'SATISFIED' || state === 'HOLDING') {
    throw new DomainError('already-reserved', 'This request already has a reservation')
  }
  if (state !== 'OPEN') throw new DomainError('wrong-state', 'The request is not open')
}
