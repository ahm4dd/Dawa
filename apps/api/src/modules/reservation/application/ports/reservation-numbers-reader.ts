/** What became of the reservations at a pharmacy. Each is counted once, when it was made. */
export interface ReservationNumbersView {
  readonly made: number
  /** Also if it ended in another way later. */
  readonly setAside: number
  /** Neither set aside nor declined yet. */
  readonly waiting: number
  /** Set aside, and nobody knows yet how it ends. */
  readonly held: number
  readonly collected: number
  readonly declined: number
  /** Neither set aside nor declined in time. */
  readonly lapsed: number
  /** Cancelled by the staff after it was set aside (BR-02). */
  readonly calledOff: number
  /** Counted against nobody: by the patient, at the counter, or because the pharmacy was stopped. */
  readonly otherwise: number
}

/** The last 7 and the last 30 days. */
export interface ReservationPeriods {
  readonly week: ReservationNumbersView
  readonly month: ReservationNumbersView
}

/** The reservations at a pharmacy in the last days (FR-PHA-040). It changes nothing. */
export abstract class ReservationNumbersReader {
  /** An unknown pharmacy has zeros. */
  abstract of(pharmacyId: string): Promise<ReservationPeriods>
}
