type IDs = Readonly<Record<string, string>>

/** A kind of work, and what it has to know. IDs only: the tables of the queue are not ours. */
export interface Job<Data extends IDs> {
  readonly name: string
  /** Never there. It only tells the compiler which data belong to the name. */
  readonly data?: Data
}

export interface JobOptions {
  /** Not before this time. */
  readonly from?: Date
  /** How often it is tried again. Without it, as often as its kind says. */
  readonly retries?: number
}

/**
 * Work for after the change: sending, reminding, clearing up. It is written down in the same
 * transaction, so an undone change leaves no work, and a crash loses none (ADR-0005). It can run
 * twice, so whoever does it asks first whether it is still needed.
 */
export abstract class Jobs {
  abstract add<Data extends IDs>(job: Job<Data>, data: Data, options?: JobOptions): Promise<void>
}
