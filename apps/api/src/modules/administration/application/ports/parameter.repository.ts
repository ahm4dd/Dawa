export interface ParameterRow {
  readonly id: string
  readonly value: number
  readonly standard: number
  readonly least: number
  readonly most: number
  readonly unit: string
  readonly mode: 'LIVE' | 'FIXED'
}

/** All values that are in force together. */
export interface ParametersNow {
  readonly version: number
  readonly rows: readonly ParameterRow[]
}

/** One version, and what it has changed. Nobody has done it if it came with a migration. */
export interface StoredChange {
  readonly version: number
  readonly at: Date
  readonly changedBy: string | null
  readonly reason: string
  readonly changes: readonly {
    readonly id: string
    readonly from: number | null
    readonly to: number
  }[]
}

export interface NewParameterSet {
  readonly changes: Readonly<Record<string, number>>
  readonly changedBy: string
  readonly reason: string
}

export abstract class ParameterRepository {
  /** Every parameter with the value in force. */
  abstract now(): Promise<ParametersNow>
  /** The newest first. */
  abstract history(most: number): Promise<StoredChange[]>
  /** Nobody else changes a parameter until the transaction ends. */
  abstract lock(): Promise<void>
  /** Writes the next version. The database checks ranges and the rules between parameters. */
  abstract addSet(set: NewParameterSet): Promise<number>
}
