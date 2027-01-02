/** Counts of all pharmacies together. No patient, no medicine and no pharmacy (INV-03, INV-11). */
export interface RequestOverviewView {
  readonly open: number
  readonly unanswered: number
  readonly askedLastHour: number
}

/** What happens now, for administrators (FR-ADM-008). It changes nothing. */
export abstract class RequestOverviewReader {
  abstract now(): Promise<RequestOverviewView>
}
