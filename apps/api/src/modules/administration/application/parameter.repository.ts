export interface ParameterRow {
  readonly id: string
  readonly value: number
  readonly standard: number
  readonly least: number
  readonly most: number
  readonly unit: string
  readonly mode: 'LIVE' | 'FIXED'
}

export interface NewParameterSet {
  readonly changes: Readonly<Record<string, number>>
  readonly changedBy: string
  readonly reason: string
}

export abstract class ParameterRepository {
  /** Every parameter with the value in force. */
  abstract list(): Promise<ParameterRow[]>
  /** Nobody else changes a parameter until the transaction ends. */
  abstract lock(): Promise<void>
  /** Writes the next version. The database checks ranges and the rules between parameters. */
  abstract addSet(set: NewParameterSet): Promise<number>
}
