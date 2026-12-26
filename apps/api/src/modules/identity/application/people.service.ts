import { Injectable } from '@nestjs/common'

import { LiveService } from '@/app/live/live.service.js'
import { AccountRepository } from '@/modules/identity/application/account.repository.js'
import { InvitationService } from '@/modules/identity/application/invitation.service.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  InvitationView,
  MemberView,
} from '@/modules/identity/application/account.repository.js'
import type { IssuedCode } from '@/modules/identity/application/invitation.service.js'
import type { Actor, StaffRole } from '@/shared-kernel/actor.js'

/** Who works where, and who administers the system. */
@Injectable()
export class PeopleService {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly invitations: InvitationService,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
  ) {}

  async staff(
    pharmacyId: string,
  ): Promise<{ members: MemberView[]; invitations: InvitationView[] }> {
    const [members, invitations] = await Promise.all([
      this.accounts.listMembers(pharmacyId),
      this.accounts.listInvitations(pharmacyId),
    ])
    return { members, invitations }
  }

  async openInvitations(): Promise<InvitationView[]> {
    return this.accounts.listInvitations()
  }

  async administrators(): Promise<{ accountId: string; name: string }[]> {
    return this.accounts.listAdministrators()
  }

  async withdraw(invitationId: string, pharmacyId?: string): Promise<void> {
    if (!(await this.accounts.revokeInvitation(invitationId, pharmacyId))) {
      throw new DomainError('not-found', 'No such open invitation')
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
      const { member } = await this.#lockMember(pharmacyId, accountId)
      assertNotSelf(actor, accountId)
      if (member.role === 'OWNER' || role === 'OWNER') {
        throw new DomainError('owner-needed', 'The owner changes only with a transfer')
      }
      if (member.role === role) return
      await this.accounts.changeRole(pharmacyId, accountId, role)
      await this.#signOut(accountId)
      await this.live.publish([`pharmacy:${pharmacyId}`])
    })
  }

  /** Ends the membership and every session of the person at once (FR-PHA-032). */
  async remove(actor: Actor, pharmacyId: string, accountId: string): Promise<void> {
    await this.transactions.run(async () => {
      const { member, members } = await this.#lockMember(pharmacyId, accountId)
      assertNotSelf(actor, accountId)
      // The last person may be an owner: a pharmacy that has nobody needs no owner (INV-16).
      if (member.role === 'OWNER' && members.length > 1) {
        throw new DomainError('owner-needed', 'A pharmacy with staff needs its owner')
      }
      await this.accounts.endMembership(pharmacyId, accountId)
      await this.accounts.revokeInvitationsFor(accountId)
      await this.#signOut(accountId)
      await this.live.publish([`pharmacy:${pharmacyId}`])
    })
  }

  /** A lost phone: the old passkeys stop working now, not when the new one is ready (FR-ACC-025). */
  async replaceDevice(actor: Actor, pharmacyId: string, accountId: string): Promise<IssuedCode> {
    return this.transactions.run(async () => {
      const { member } = await this.#lockMember(pharmacyId, accountId)
      assertNotSelf(actor, accountId)
      // Whoever has the new code is this person, so an owner cannot decide it for other pharmacies.
      const found = await this.accounts.findActor(accountId)
      if (actor.kind !== 'admin' && found && found.memberships.length > 1) {
        throw new DomainError('forbidden', 'This person also works somewhere else')
      }
      return this.#replaceDevice(actor, {
        kind: 'staff',
        accountId,
        name: member.name,
        pharmacyId,
      })
    })
  }

  /** Another administrator has to do it (FR-ACC-019). */
  async replaceAdministratorDevice(actor: Actor, accountId: string): Promise<IssuedCode> {
    return this.transactions.run(async () => {
      assertNotSelf(actor, accountId)
      const administrators = await this.accounts.listAdministrators()
      const found = administrators.find((each) => each.accountId === accountId)
      if (!found) throw new DomainError('not-found', 'No such administrator')
      return this.#replaceDevice(actor, {
        kind: 'admin',
        accountId,
        name: found.name,
        pharmacyId: null,
      })
    })
  }

  async #replaceDevice(
    actor: Actor,
    person: {
      readonly kind: 'staff' | 'admin'
      readonly accountId: string
      readonly name: string
      readonly pharmacyId: string | null
    },
  ): Promise<IssuedCode> {
    await this.accounts.lockAccount(person.accountId)
    await this.accounts.revokeInvitationsFor(person.accountId)
    // First the passkeys: a sign-in that is just happening holds one, and is then ended too.
    await this.accounts.removePasskeys(person.accountId)
    await this.#signOut(person.accountId)
    return this.invitations.issue({
      ...person,
      purpose: 'NEW_DEVICE',
      role: null,
      issuedBy: actor.accountId,
    })
  }

  /** Also ends the open live streams of the person, as soon as this is stored. */
  async #signOut(accountId: string): Promise<void> {
    await this.accounts.endSessions(accountId)
    await this.live.signOut(accountId)
  }

  async #lockMember(
    pharmacyId: string,
    accountId: string,
  ): Promise<{ member: MemberView; members: MemberView[] }> {
    const members = (await this.accounts.lockStaff(pharmacyId))
      ? await this.accounts.listMembers(pharmacyId)
      : []
    const member = members.find((each) => each.accountId === accountId)
    if (!member) throw new DomainError('not-found', 'This person does not work here')
    return { member, members }
  }
}

/** Nobody can lock themselves out, or give themselves another role. */
function assertNotSelf(actor: Actor, accountId: string): void {
  if (actor.accountId === accountId) {
    throw new DomainError('forbidden', 'Somebody else has to do this')
  }
}
