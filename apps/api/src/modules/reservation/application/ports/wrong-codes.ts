export interface Attempt {
  readonly accountId: string
  readonly at: Date
  /** Older attempts do not count. */
  readonly since: Date
  readonly most: number
}

/** The wrong pickup codes of each member of staff (FR-RES-021). */
export abstract class WrongCodes {
  /**
   * Counts an attempt before anybody knows whether it is right, so that many at the same moment do
   * not all pass. If there were too many, it counts nothing and says when the oldest one was.
   */
  abstract take(attempt: Attempt): { readonly oldest: Date } | undefined
  /** It was not a wrong code after all. */
  abstract giveBack(attempt: Attempt): void
  /** For the demo, which starts again from nothing. */
  abstract clear(): void
}
