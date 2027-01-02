import type { AnswerStatus } from '@/modules/discovery/domain/policies/answers.js'
import type { TypedName } from '@/modules/discovery/domain/policies/typed-name.js'

/** One medicine of a request. */
export interface LineRow {
  readonly id: string
  /** Null for a typed name. */
  readonly medicineId: string | null
  /** Null for a medicine of the list, and once the text was deleted (`P-69`). */
  readonly typed: TypedName | null
  readonly packs: number
}

/** The medicine and the packs that a pharmacy has. Null if the answer is not positive. */
export interface OfferedMedicine {
  readonly medicineId: string
  readonly packs: number
}

export interface AnswerRow {
  readonly id: string
  readonly lineId: string
  readonly pharmacyId: string
  readonly status: AnswerStatus
  readonly offered: OfferedMedicine | null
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
  readonly lines: readonly (LineRow & {
    readonly answer: AnswerStatus | null
    readonly offered: OfferedMedicine | null
  })[]
  readonly askedAt: Date
  readonly answerUntil: Date
  readonly closed: boolean
}

/** Which requests of a patient (FR-ACC-020). */
export interface HistoryPart {
  /** `P-18a`. What still runs is shown however old it is. */
  readonly days: number
  /**
   * The next older ones after this request, whether they are over or not: that can change between two
   * calls, and then a request would come without its reservations. None, if it is not their own.
   */
  readonly before?: string | undefined
}

/** FR-RSP-015. `none`: this pharmacy has not answered. */
export type OwnAnswer = 'had' | 'had-not' | 'none'

/** Which closed requests of a pharmacy. */
export interface EarlierPart {
  /** `P-71` */
  readonly days: number
  /** About the medicine in `found`, or about any medicine without it. */
  readonly answer?: OwnAnswer | undefined
  /** The next older ones after this broadcast. None, if it was not sent to this pharmacy. */
  readonly before?: string | undefined
  readonly found?:
    | {
        /** Medicines that were asked for, or offered by this pharmacy. */
        readonly medicineIds: readonly string[]
        /** Words that must all stand in a typed name. */
        readonly typed: string
        /** A whole reference. */
        readonly publicRef: string | null
      }
    | undefined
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
  abstract shownTo(patientId: string, part: HistoryPart): Promise<string[]>
  abstract listForPatient(patientId: string, part: HistoryPart): Promise<PatientRow[]>
  abstract listForPharmacy(pharmacyId: string): Promise<BoardRow[]>
  /** At most 50, the newest first, and only what is closed on the board (FR-REQ-043). */
  abstract listEarlier(pharmacyId: string, part: EarlierPart): Promise<BoardRow[]>
  /**
   * Writes down that the patient is shown these offers for the first time. Returns those that still
   * stand: a pharmacy may have taken one back a moment ago.
   */
  abstract markShown(answerIds: readonly string[]): Promise<ReadonlySet<string>>
  /** Until when the pharmacy can answer an open request to which it has not said anything. */
  abstract waitsUntil(requestId: string, pharmacyId: string): Promise<Date | undefined>
  abstract askedPharmacies(requestId: string): Promise<string[]>
  /** Who has a request that this pharmacy was asked about and that is not over. */
  abstract patientsAskingAt(pharmacyId: string): Promise<string[]>
}
