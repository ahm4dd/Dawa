import type { LineRow } from './request-reader.js'
import type { RequestState } from '@/modules/discovery/domain/aggregates/request.js'
import type { AnswerStatus, LineAnswer } from '@/modules/discovery/domain/policies/answers.js'
import type { Member } from '@/shared-kernel/actor.js'

/** A request as one of the pharmacies that were asked can act on it. */
export interface AskedRequest {
  readonly requestId: string
  readonly patientId: string
  /** False once the time to answer is over. */
  readonly inTime: boolean
  readonly lines: readonly LineRow[]
}

export type GivenAnswer = LineAnswer & { readonly lineId: string }

/** An answer that stands. */
export interface CurrentAnswer {
  readonly status: AnswerStatus
  readonly medicineId: string | null
  readonly packs: number | null
}

/** One medicine that a pharmacy has offered for a request. */
export interface Offer {
  readonly requestLineId: string
  readonly responseId: string
  /**
   * It is not what the patient asked for: fewer packs, or a medicine that a pharmacist has chosen.
   * The patient must have read and accepted that (FR-RES-003).
   */
  readonly mustAccept: boolean
  readonly productId: string
  readonly quantity: number
}

export abstract class AnswerRepository {
  /** Locks nothing, so it does not say in which state the request is. */
  abstract findAsked(
    asked: { readonly broadcastId: string } | { readonly requestId: string },
    pharmacyId: string,
  ): Promise<AskedRequest | undefined>
  /**
   * For answering. Shares the lock of the request: pharmacies answer at the same time, and nobody
   * can change the request meanwhile. It does not end one whose time is over, and only says so.
   */
  abstract shareAsked(
    broadcastId: string,
    pharmacyId: string,
  ): Promise<(AskedRequest & { readonly state: RequestState }) | undefined>
  /** False if this pharmacy has already answered (INV-05). */
  abstract add(
    asked: AskedRequest,
    member: Member,
    answers: readonly GivenAnswer[],
  ): Promise<boolean>
  abstract current(lineId: string, pharmacyId: string): Promise<CurrentAnswer | undefined>
  /** Whether the patient has reserved it at this pharmacy, or has collected it there. */
  abstract isHeldAt(lineId: string, pharmacyId: string): Promise<boolean>
  /** Keeps the old answers as history (FR-RSP-012). */
  abstract replace(
    asked: AskedRequest,
    member: Member,
    answers: readonly GivenAnswer[],
  ): Promise<void>
  /** What the pharmacy has of these medicines, as far as the patient was shown it (INV-11). */
  abstract offersOf(
    requestId: string,
    pharmacyId: string,
    lineIds: readonly string[],
  ): Promise<Offer[]>
}
