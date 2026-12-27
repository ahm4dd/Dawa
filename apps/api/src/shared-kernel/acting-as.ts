/** Says who does something that no request asked for, for the audit record (FR-AUD-002). */
export abstract class ActingAs {
  /** What happens by itself: the clock, and the start of the server. */
  abstract asSystem<T>(work: () => Promise<T>): Promise<T>
  /** Somebody who runs a command on the server. */
  abstract asOperator<T>(work: () => Promise<T>): Promise<T>
}
