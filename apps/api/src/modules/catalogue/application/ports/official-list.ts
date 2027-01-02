export interface ImportReport {
  readonly total: number
  readonly added: number
  readonly changed: number
  /** No longer on the official list. They stay in the database for old requests. */
  readonly hidden: number
}

export abstract class OfficialList {
  /**
   * Makes the catalogue equal to the official list that came with this version. Names that no
   * pharmacist has confirmed are stored only on request (NFR-SAF-03).
   */
  abstract import(withUnchecked: boolean): Promise<ImportReport>
}
