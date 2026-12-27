import { Injectable } from '@nestjs/common'

import { LiveService } from '@/app/live/live.service.js'
import { AccountRepository } from '@/modules/identity/application/ports/account.repository.js'
import { InvitationService } from '@/modules/identity/application/services/invitation.service.js'
import { assertSomebodyElse } from '@/shared-kernel/actor.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { IssuedCode } from '@/modules/identity/application/services/invitation.service.js'
import type { Actor } from '@/shared-kernel/actor.js'

/** Whose device is replaced. */
type DeviceOwner =
  | { readonly kind: 'admin'; readonly accountId: string; readonly pharmacyId: null }
  | { readonly kind: 'staff'; readonly accountId: string; readonly pharmacyId: string }

/**
 * What others may do with somebody's account. The caller decides whether they may: here the
 * administrators, in the pharmacy module the staff.
 */
@Injectable()
export class PeopleService {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly invitations: InvitationService,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
  ) {}

  async names(accountIds: readonly string[]): Promise<ReadonlyMap<string, string>> {
    return this.accounts.listNames(accountIds)
  }

  async administrators(): Promise<{ accountId: string; name: string }[]> {
    return this.accounts.listAdministrators()
  }

  /** For commands on the server, where a name is only typed and proves nothing. */
  async findAdministrator(name: string): Promise<string> {
    const found = (await this.administrators()).filter((each) => each.name === name)
    const [only] = found
    if (!only || found.length > 1) {
      throw new DomainError('not-found', `${found.length} administrators have the name "${name}"`)
    }
    return only.accountId
  }

  /** Another administrator has to do it (FR-ACC-019). */
  async replaceAdministratorDevice(actor: Actor, accountId: string): Promise<IssuedCode> {
    return this.transactions.run(async () => {
      assertSomebodyElse(actor, accountId)
      const administrators = await this.accounts.listAdministrators()
      if (!administrators.some((each) => each.accountId === accountId)) {
        throw new DomainError('not-found', 'No such administrator')
      }
      return this.replaceDevice(actor, { kind: 'admin', accountId, pharmacyId: null })
    })
  }

  /** The old passkeys stop working now, not when the new one is ready (FR-ACC-025). */
  async replaceDevice(actor: Actor, person: DeviceOwner): Promise<IssuedCode> {
    return this.transactions.run(async () => {
      const { accountId } = person
      await this.invitations.assertMayIssue(actor, [accountId])
      const names = await this.accounts.listNames([accountId])
      await this.accounts.revokeInvitationsOf(accountId)
      // First the passkeys: a sign-in that is just happening holds one, and is then ended too.
      await this.accounts.removePasskeys(accountId)
      await this.signOut(accountId)
      return this.invitations.issue({
        ...person,
        name: names.get(accountId) ?? null,
        purpose: 'NEW_DEVICE',
        role: null,
        issuedBy: actor.accountId,
      })
    })
  }

  /** Also what the person has sent out: it could let them in again. */
  async withdrawInvitationsOf(accountId: string): Promise<void> {
    await this.accounts.revokeInvitationsOf(accountId)
  }

  async suspend(accountId: string): Promise<void> {
    await this.accounts.suspend(accountId)
  }

  /** Everywhere, and also ends the open live streams, as soon as this is stored. */
  async signOut(accountId: string): Promise<void> {
    await this.accounts.endSessions(accountId)
    await this.live.signOut(accountId)
  }
}
