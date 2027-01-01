/** How a pharmacy answers. No patient, no medicine, and nothing about others (FR-REQ-043). */
export interface RequestNumbersView {
  readonly received: number
  /** At least one answer, of any kind. */
  readonly answered: number
  /** Not answered yet, and it still can be. */
  readonly waiting: number
  /** To the first answer, the median. Null without an answer. */
  readonly secondsToAnswer: number | null
  /** One for each medicine: the answer that stands now. */
  readonly answers: number
  readonly positive: number
}

/** The last 7 and the last 30 days. */
export interface RequestPeriods {
  readonly week: RequestNumbersView
  readonly month: RequestNumbersView
}

/** The requests that a pharmacy got in the last days (FR-PHA-040). It changes nothing. */
export abstract class RequestNumbersReader {
  /** An unknown pharmacy has zeros. */
  abstract of(pharmacyId: string): Promise<RequestPeriods>
}
