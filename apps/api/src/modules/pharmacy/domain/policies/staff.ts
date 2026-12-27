import { assertSomebodyElse } from '@/shared-kernel/actor.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type { Actor, StaffRole } from '@/shared-kernel/actor.js'

export interface StaffMember {
  readonly accountId: string
  readonly role: StaffRole
  readonly joinedAt: Date
}

/**
 * Everybody who works at one pharmacy now. They are looked at together, because the rule about the
 * owner is about all of them (INV-16). The database has the same rule as a last guard.
 */
export class Staff {
  readonly members: readonly StaffMember[]

  constructor(members: readonly StaffMember[]) {
    this.members = members
  }

  /** The first person of a pharmacy is its owner, and there is never a second one. */
  assertRoomFor(role: StaffRole): void {
    const hasOwner = this.members.some((member) => member.role === 'OWNER')
    if (role === 'OWNER' && hasOwner) {
      throw new DomainError('owner-exists', 'This pharmacy has an owner')
    }
    if (role !== 'OWNER' && !hasOwner) {
      throw new DomainError('owner-needed', 'The owner of this pharmacy must join first')
    }
  }

  /** False if the person has this role already. */
  mayChangeRole(actor: Actor, accountId: string, role: StaffRole): boolean {
    const member = this.#colleague(actor, accountId)
    if (member.role === 'OWNER' || role === 'OWNER') {
      throw new DomainError('owner-needed', 'The owner changes only with a transfer')
    }
    return member.role !== role
  }

  /** The last person may be an owner: a pharmacy that has nobody needs no owner. */
  assertMayRemove(actor: Actor, accountId: string): void {
    const member = this.#colleague(actor, accountId)
    if (member.role === 'OWNER' && this.members.length > 1) {
      throw new DomainError('owner-needed', 'A pharmacy with staff needs its owner')
    }
  }

  /**
   * Whoever gets the code for a new device is this person. So an owner cannot decide it for
   * somebody who also works at another pharmacy.
   */
  assertMayReplaceDevice(actor: Actor, accountId: string, workplaces: number): void {
    this.#colleague(actor, accountId)
    if (actor.kind !== 'admin' && workplaces > 1) {
      throw new DomainError('forbidden', 'This person also works somewhere else')
    }
  }

  #colleague(actor: Actor, accountId: string): StaffMember {
    const member = this.members.find((each) => each.accountId === accountId)
    if (!member) throw new DomainError('not-found', 'This person does not work here')
    assertSomebodyElse(actor, accountId)
    return member
  }
}
