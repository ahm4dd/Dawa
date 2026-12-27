import type {
  AnswerStatus,
  RequestState,
  WantedMedicine,
} from '@/modules/discovery/domain/request.js'
import type { Member } from '@/shared-kernel/actor.js'

export interface NewRequest {
  readonly patientId: string
  readonly publicRef: string
  readonly wanted: readonly WantedMedicine[]
  readonly pharmacyIds: readonly string[]
  readonly submittedAt: Date
  readonly expiresAt: Date
  /** The parameters that its fixed limits and times come from (INV-06). */
  readonly paramVersion: number
}

/** One medicine of a request. */
export interface LineRow extends WantedMedicine {
  readonly id: string
}

export interface AnswerRow {
  readonly id: string
  readonly lineId: string
  readonly pharmacyId: string
  readonly status: AnswerStatus
  readonly answeredAt: Date
  readonly withdrawnAt: Date | null
  /** When the patient was first shown it. */
  readonly shownAt: Date | null
}

export interface PatientRow {
  readonly id: string
  readonly publicRef: string
  readonly lines: readonly LineRow[]
  readonly askedAt: Date
  readonly askedPharmacies: readonly string[]
  /** The oldest first, also those that were taken back. */
  readonly answers: readonly AnswerRow[]
  /** Pharmacies can answer until then. */
  readonly answersUntil: Date
  /** The patient can reserve until then. */
  readonly expiresAt: Date
  /** The patient has closed it. */
  readonly closed: boolean
  /** Its time is over, and nothing is held any more. */
  readonly ended: boolean
}

export interface BoardRow {
  readonly id: string
  readonly publicRef: string
  readonly lines: readonly (LineRow & { readonly answer: AnswerStatus | null })[]
  readonly askedAt: Date
  readonly answerUntil: Date
  readonly closed: boolean
}

/** A request as one of the pharmacies that were asked can act on it. */
export interface AskedRequest {
  readonly requestId: string
  readonly patientId: string
  readonly state: RequestState
  readonly inTime: boolean
  readonly lines: readonly LineRow[]
}

export interface GivenAnswer {
  readonly lineId: string
  readonly status: AnswerStatus
}

export interface EndedRequest {
  readonly patientId: string
  readonly pharmacyIds: readonly string[]
}

/** One medicine that a pharmacy has offered for a request. */
export interface Offer {
  readonly requestLineId: string
  readonly responseId: string
  readonly productId: string
  readonly quantity: number
}

export abstract class RequestRepository {
  /** Creates the request, sends it to the pharmacies and opens it. Undefined if the reference is taken. */
  abstract open(request: NewRequest): Promise<string | undefined>
  /** The newest requests of a patient, as many as the app shows. */
  abstract recentOf(patientId: string): Promise<string[]>
  abstract listForPatient(patientId: string): Promise<PatientRow[]>
  /**
   * Writes down that the patient is shown these offers for the first time. Returns those that still
   * stand: a pharmacy may have taken one back a moment ago.
   */
  abstract markShown(answerIds: readonly string[]): Promise<ReadonlySet<string>>
  abstract listForPharmacy(pharmacyId: string): Promise<BoardRow[]>
  abstract findAsked(broadcastId: string, pharmacyId: string): Promise<AskedRequest | undefined>
  /** Like `findAsked`, but locks the request as `lockState` does. */
  abstract lockAsked(
    asked: { readonly broadcastId: string } | { readonly requestId: string },
    pharmacyId: string,
  ): Promise<AskedRequest | undefined>
  /** False if this pharmacy has already answered (INV-05). */
  abstract addAnswers(
    asked: AskedRequest,
    member: Member,
    answers: readonly GivenAnswer[],
  ): Promise<boolean>
  abstract currentAnswer(lineId: string, pharmacyId: string): Promise<AnswerStatus | undefined>
  /** Whether the patient has reserved it at this pharmacy, or has collected it there. */
  abstract isHeldAt(lineId: string, pharmacyId: string): Promise<boolean>
  /** Keeps the old answers as history (FR-RSP-012). */
  abstract replaceAnswers(
    asked: AskedRequest,
    member: Member,
    answers: readonly GivenAnswer[],
  ): Promise<void>
  /**
   * Locks the request, so that everything that changes it waits in line. A request whose time is
   * over has ended after this, also if the clock has not come round yet.
   */
  abstract lockState(requestId: string, patientId?: string): Promise<RequestState | undefined>
  /** What the pharmacy has of these medicines, as far as the patient was shown it (INV-11). */
  abstract offersOf(
    requestId: string,
    pharmacyId: string,
    lineIds: readonly string[],
  ): Promise<Offer[]>
  /** After its reservations have changed: writes down the state that follows from them. */
  abstract settle(requestId: string): Promise<void>
  /**
   * Opens it again and gives the patient more time. False if the request has that much time anyway,
   * or if it has got more time too often.
   */
  abstract reopen(requestId: string, until: Date, most: number): Promise<boolean>
  /** The version of the parameters that it began with (INV-06). */
  abstract paramVersionOf(requestId: string): Promise<number>
  /** Who has a request that this pharmacy was asked about and that is not over. */
  abstract patientsAskingAt(pharmacyId: string): Promise<string[]>
  /** Ends requests whose time is over, and returns whom to tell. */
  abstract endOverdue(): Promise<EndedRequest[]>
  abstract markClosed(requestId: string): Promise<void>
  abstract askedPharmacies(requestId: string): Promise<string[]>
}
