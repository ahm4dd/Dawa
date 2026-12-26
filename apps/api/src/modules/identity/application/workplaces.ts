import type { Membership, StaffRole } from '@/shared-kernel/actor.js'

export interface Workplace {
  readonly pharmacyId: string
  readonly role: StaffRole
}

/**
 * What this module has to know about pharmacies. It does not know the pharmacy module; that one
 * knows this module, and answers here (SAD §7.2).
 */
export abstract class Workplaces {
  /** Where the person works now. */
  abstract of(accountId: string): Promise<Membership[]>
  /** The number of every pharmacy, by its ID. */
  abstract numbers(): Promise<ReadonlyMap<string, number>>
  /** Refuses a second owner, and staff without an owner (INV-16). */
  abstract assertRoom(workplace: Workplace): Promise<void>
  /** Checks the same again, and stores it. */
  abstract join(accountId: string, workplace: Workplace): Promise<void>
}
