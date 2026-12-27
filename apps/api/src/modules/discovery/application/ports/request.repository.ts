import type { Request, WantedMedicine } from '@/modules/discovery/domain/aggregates/request.js'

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

export interface EndedRequest {
  readonly patientId: string
  readonly pharmacyIds: readonly string[]
}

/**
 * Everything here runs inside a transaction and refuses to run outside of one. `load` and `save`
 * must be in the same one.
 */
export abstract class RequestRepository {
  /**
   * Before the pharmacies are locked (SAD §10.5). Two requests of one patient at the same moment must
   * not have more typed names together than `P-68`.
   */
  abstract lockTypedNames(patientId: string): Promise<void>
  /** Creates the request, sends it to the pharmacies and opens it. Undefined if the reference is taken. */
  abstract open(request: NewRequest): Promise<string | undefined>
  /**
   * Locks the request, so that everything that changes it waits in line. A request whose time is
   * over has ended after this, also if the clock has not come round yet. With a patient, only if it
   * is theirs. After a change of its reservations it must be loaded again.
   */
  abstract load(requestId: string, patientId?: string): Promise<Request | undefined>
  abstract save(request: Request): Promise<void>
  /** Ends requests whose time is over, and returns whom to tell. */
  abstract endOverdue(): Promise<EndedRequest[]>
  /** Deletes what patients have typed, `days` after they asked (`P-69`). */
  abstract forgetTypedNames(days: number): Promise<void>
}
