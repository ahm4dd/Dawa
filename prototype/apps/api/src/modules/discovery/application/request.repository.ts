import type { AnswerStatus, RequestState } from '@/modules/discovery/domain/request.js'

export interface AskedMedicine {
  readonly id: string
  readonly name: string
  readonly strength: string
  readonly form: 'tablet' | 'capsule' | 'inhaler' | 'pen' | 'sachet' | 'syrup'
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
  readonly offers: readonly { readonly id: string; readonly number: number }[]
}

export interface BoardEntry {
  readonly id: string
  readonly medicine: AskedMedicine
  readonly packs: number
  readonly askedAt: Date
  readonly answer: AnswerStatus | null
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
  /** False if this pharmacy has already answered (INV-05). */
  abstract addAnswer(line: AskedLine, pharmacyId: string, status: AnswerStatus): Promise<boolean>
  /** Locks the request, so that simultaneous reservations wait for each other. */
  abstract lockState(requestId: string, patientId: string): Promise<RequestState | undefined>
  abstract offersOf(requestId: string, pharmacyId: string): Promise<Offer[]>
  abstract markSatisfied(requestId: string): Promise<void>
}
