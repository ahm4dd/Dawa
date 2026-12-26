export interface ImportReport {
  readonly total: number
  readonly added: number
  readonly changed: number
  /** No longer on the official list. They stay in the database for old requests. */
  readonly hidden: number
}

export abstract class OfficialList {
  /** Makes the catalogue equal to the official list that came with this version. */
  abstract import(): Promise<ImportReport>
}
