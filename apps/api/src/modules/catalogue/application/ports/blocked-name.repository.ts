export interface StoredBlockedName {
  readonly key: string
  readonly name: string
  readonly at: Date
}

/** The names that administrators have blocked, beside those of the national list (INV-09). */
export abstract class BlockedNameRepository {
  /** The newest first. Only those that count. */
  abstract list(): Promise<StoredBlockedName[]>
  /** `key` is the name as the search writes it. Changes nothing if it is blocked already. */
  abstract block(name: { key: string; written: string; by: string; at: Date }): Promise<void>
  /**
   * Whether a medicine that everybody can ask for would be refused because of this name, or a form
   * or route: people type those beside the name, so "tablet" would refuse nearly everything.
   * Also true if nothing of the name is left to compare, as in an alphabet that nobody can type.
   */
  abstract hitsOffered(key: string): Promise<boolean>
  /** False if no administrator has blocked it, or not any more. */
  abstract allow(name: { key: string; by: string; at: Date }): Promise<boolean>
}
