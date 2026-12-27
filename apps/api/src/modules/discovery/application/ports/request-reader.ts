import type { WantedMedicine } from '@/modules/discovery/domain/aggregates/request.js'
import type { AnswerStatus } from '@/modules/discovery/domain/policies/answers.js'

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

/**
 * What people see of requests. A list always has everything that still runs, and only the newest of
 * what is over: a code that waits or a question without an answer must not disappear.
 *
 * An open request ends with its time. Until there are quotas (issue 51), nothing else limits how many
 * of them run at once.
 */
export abstract class RequestReader {
  /** The IDs of `listForPatient`. */
  abstract shownTo(patientId: string): Promise<string[]>
  abstract listForPatient(patientId: string): Promise<PatientRow[]>
  abstract listForPharmacy(pharmacyId: string): Promise<BoardRow[]>
  /**
   * Writes down that the patient is shown these offers for the first time. Returns those that still
   * stand: a pharmacy may have taken one back a moment ago.
   */
  abstract markShown(answerIds: readonly string[]): Promise<ReadonlySet<string>>
  abstract askedPharmacies(requestId: string): Promise<string[]>
  /** Who has a request that this pharmacy was asked about and that is not over. */
  abstract patientsAskingAt(pharmacyId: string): Promise<string[]>
}
