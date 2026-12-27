/** Who may hear that something changed: one patient, or everybody at one pharmacy. */
export type Audience = `patient:${string}` | `pharmacy:${string}`

/** Tells open pages that they are out of date. Inside a transaction, only after the commit. */
export abstract class LiveNews {
  abstract publish(audiences: readonly Audience[]): Promise<void>
  /** `reset` is for the demo: everything that a page knows is gone. */
  abstract publishToEveryone(event: 'changed' | 'reset'): Promise<void>
}
