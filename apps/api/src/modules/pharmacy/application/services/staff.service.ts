import { Injectable } from '@nestjs/common'

import { InvitationService, PeopleService } from '@/modules/identity/index.js'
import { StaffRepository } from '@/modules/pharmacy/application/ports/staff.repository.js'
import { Staff } from '@/modules/pharmacy/domain/policies/staff.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { InvitationView, IssuedCode } from '@/modules/identity/index.js'
import type { StaffMember } from '@/modules/pharmacy/domain/policies/staff.js'
import type { Actor, StaffRole } from '@/shared-kernel/actor.js'

export interface NamedMember extends StaffMember {
  readonly name: string
}

/** The staff of one pharmacy, for its owner and for administrators. */
@Injectable()
export class StaffService {
  constructor(
    private readonly staff: StaffRepository,
    private readonly people: PeopleService,
    private readonly invitations: InvitationService,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  async list(
    pharmacyId: string,
  ): Promise<{ members: NamedMember[]; invitations: InvitationView[] }> {
    const { members } = await this.staff.load(pharmacyId)
    const names = await this.people.names(members.map(({ accountId }) => accountId))
    return {
      members: members.map((each) => ({ ...each, name: names.get(each.accountId) ?? '' })),
      invitations: await this.invitations.listOpen(pharmacyId),
    }
  }

  /** A new role counts at once. The person signs in again, so that nothing old goes on. */
  async changeRole(
    actor: Actor,
    pharmacyId: string,
    accountId: string,
    role: StaffRole,
  ): Promise<void> {
    await this.transactions.run(async () => {
      const staff = await this.#lock(pharmacyId)
      if (!staff.mayChangeRole(actor, accountId, role)) return
      await this.staff.changeRole({ accountId, pharmacyId }, role)
      await this.people.signOut(accountId)
      await this.live.publish([`pharmacy:${pharmacyId}`])
    })
  }

  /** Ends the membership and every session of the person at once (FR-PHA-032). */
  async remove(actor: Actor, pharmacyId: string, accountId: string): Promise<void> {
    await this.transactions.run(async () => {
      const staff = await this.#lock(pharmacyId)
      staff.assertMayRemove(actor, accountId)
      await this.staff.end({ accountId, pharmacyId })
      const elsewhere = await this.staff.listWorkplaces(accountId)
      if (elsewhere.length === 0) await this.people.suspend(accountId)
      await this.people.withdrawInvitationsOf(accountId)
      await this.people.signOut(accountId)
      await this.live.publish([`pharmacy:${pharmacyId}`])
    })
  }

  /** A lost phone (FR-ACC-025). */
  async replaceDevice(actor: Actor, pharmacyId: string, accountId: string): Promise<IssuedCode> {
    return this.transactions.run(async () => {
      const staff = await this.#lock(pharmacyId)
      const workplaces = await this.staff.listWorkplaces(accountId)
      staff.assertMayReplaceDevice(actor, accountId, workplaces.length)
      return this.people.replaceDevice(actor, { kind: 'staff', accountId, pharmacyId })
    })
  }

  /** At a pharmacy that does not exist, nobody works. */
  async #lock(pharmacyId: string): Promise<Staff> {
    return (await this.staff.lock(pharmacyId)) ?? new Staff([])
  }
}
