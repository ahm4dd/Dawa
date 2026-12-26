import type { Form } from '@/modules/catalogue/index.js'
import type { AnswerStatus, RequestState } from '@/modules/discovery/domain/request.js'
import type { KnownPharmacy, PharmacyCard } from '@/modules/pharmacy/index.js'

export interface AskedMedicine {
  readonly id: string
  readonly name: string
  readonly strength: string
  readonly form: Form
  /** Empty if the source does not say. */
  readonly officialForm: string
  readonly route: string
}

export interface NewRequest {
  readonly patientId: string
  readonly medicineId: string
  readonly packs: number
  readonly pharmacyIds: readonly string[]
  readonly submittedAt: Date
  readonly expiresAt: Date
}

export interface PatientRequestView {
  readonly id: string
  readonly medicine: AskedMedicine
  readonly packs: number
  readonly askedAt: Date
  readonly asked: number
  readonly answered: number
  readonly offers: readonly { readonly pharmacy: PharmacyCard; readonly answeredAt: Date }[]
  readonly withdrawn: readonly {
    readonly pharmacy: KnownPharmacy
    readonly answeredAt: Date
    readonly withdrawnAt: Date
  }[]
  readonly closed: boolean
}

export interface BoardEntry {
  readonly id: string
  readonly medicine: AskedMedicine
  readonly packs: number
  readonly askedAt: Date
  readonly answer: AnswerStatus | null
  readonly closed: boolean
}

export interface AskedLine {
  readonly requestId: string
  readonly patientId: string
  readonly state: RequestState
  readonly lineId: string
  readonly packs: number
}

/** One medicine that a pharmacy has offered for a request. */
export interface Offer {
  readonly requestLineId: string
  readonly responseId: string
  readonly productId: string
  readonly quantity: number
}

export abstract class RequestRepository {
  /** Creates the request, sends it to the pharmacies and opens it. */
  abstract open(request: NewRequest): Promise<string>
  abstract listForPatient(patientId: string, maxOffers: number): Promise<PatientRequestView[]>
  abstract listForPharmacy(pharmacyId: string): Promise<BoardEntry[]>
  abstract findAsked(broadcastId: string, pharmacyId: string): Promise<AskedLine | undefined>
  /** Like `findAsked`, but locks the request as `lockState` does. */
  abstract lockAsked(
    asked: { readonly broadcastId: string } | { readonly requestId: string },
    pharmacyId: string,
  ): Promise<AskedLine | undefined>
  /** False if this pharmacy has already answered (INV-05). */
  abstract addAnswer(line: AskedLine, pharmacyId: string, status: AnswerStatus): Promise<boolean>
  abstract currentAnswer(line: AskedLine, pharmacyId: string): Promise<AnswerStatus | undefined>
  /** Keeps the old answer as history (FR-RSP-012). */
  abstract replaceAnswer(line: AskedLine, pharmacyId: string, status: AnswerStatus): Promise<void>
  /** Locks the request, so that everything that changes it waits in line. */
  abstract lockState(requestId: string, patientId?: string): Promise<RequestState | undefined>
  abstract offersOf(requestId: string, pharmacyId: string): Promise<Offer[]>
  abstract markSatisfied(requestId: string): Promise<void>
  abstract markOpenAgain(requestId: string): Promise<void>
  abstract markClosed(requestId: string): Promise<void>
  abstract askedPharmacies(requestId: string): Promise<string[]>
}
