import { Injectable } from '@nestjs/common'

import { LiveService } from '@/app/live/live.service.js'
import { AccountRepository } from '@/modules/identity/application/account.repository.js'
import { Passkeys } from '@/modules/identity/application/passkeys.js'
import { Sessions } from '@/modules/identity/application/sessions.js'
import { assertMayRemovePasskey } from '@/modules/identity/domain/own-passkeys.js'
import { isSessionOver } from '@/modules/identity/domain/session-limits.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { SessionWatch } from '@/app/live/session-watch.js'
import type {
  CreatedPasskey,
  OwnPasskey,
  PasskeyQuestion,
  UsedPasskey,
} from '@/modules/identity/application/passkeys.js'
import type { Place } from '@/modules/identity/application/sessions.js'
import type { AccountKind, Actor } from '@/shared-kernel/actor.js'

/** Signing in and out, and what a person has for it: passkeys and sessions (ADR-0025). */
@Injectable()
export class SignIn implements SessionWatch {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly passkeys: Passkeys,
    private readonly sessions: Sessions,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
  ) {}

  async options(): Promise<PasskeyQuestion> {
    return this.passkeys.ask()
  }

  /**
   * One answer for every reason to refuse. `assertAddress` gets the kind of account and refuses
   * people who are at the address of others.
   */
  async withPasskey(
    passkey: UsedPasskey,
    assertAddress: (kind: AccountKind) => void,
  ): Promise<void> {
    // In one transaction: the passkey stays locked until the session exists, so whoever takes the
    // passkey away also ends this session.
    const isSignedIn = await this.transactions.run(async () => {
      const accountId = await this.passkeys.prove(passkey)
      const person = accountId && (await this.accounts.findActive(accountId))
      // Not an error in here: the challenge must stay used.
      if (!person) return false
      assertAddress(person.kind)
      await this.sessions.start(person.accountId, 'passkey')
      return true
    })
    if (!isSignedIn) throw refused()
  }

  /** In one transaction, so that nobody can take the new device away between the two. */
  async byJoining(join: () => Promise<string>): Promise<void> {
    await this.transactions.run(async () => {
      await this.sessions.start(await join(), 'invitation')
    })
  }

  async signOut({ accountId }: Actor): Promise<void> {
    await this.sessions.end()
    await this.live.signOut(accountId)
  }

  async signOutEverywhere({ accountId }: Actor): Promise<void> {
    await this.sessions.endAll(accountId)
    await this.live.signOut(accountId)
  }

  async places({ accountId, kind }: Actor): Promise<Place[]> {
    const sessions = await this.sessions.list(accountId)
    return sessions.filter((session) => !isSessionOver(kind, session, new Date()))
  }

  async endPlace({ accountId }: Actor, sessionId: string): Promise<void> {
    if (!(await this.sessions.endOne(accountId, sessionId))) {
      throw new DomainError('not-found', 'No such session')
    }
    await this.live.signOut(accountId)
  }

  async confirmOptions({ accountId }: Actor): Promise<PasskeyQuestion> {
    return this.passkeys.ask(accountId)
  }

  /** Proves again that it is this person, and gives the session a new token. */
  async confirm({ accountId, sessionId }: Actor, passkey: UsedPasskey): Promise<void> {
    // In one transaction, for the same reason as signing in.
    const isRenewed = await this.transactions.run(async () => {
      const proven = await this.passkeys.prove(passkey, accountId)
      if (!proven || !sessionId) return false
      return this.sessions.renew(sessionId, new Date())
    })
    if (!isRenewed) throw refused()
  }

  async ownPasskeys({ accountId }: Actor): Promise<OwnPasskey[]> {
    return this.passkeys.list(accountId)
  }

  async newPasskeyOptions({ accountId, name }: Actor): Promise<PasskeyQuestion> {
    return this.passkeys.askForNew({ id: accountId, name: name ?? 'Dawa' })
  }

  async addPasskey({ accountId, sessionId }: Actor, passkey: CreatedPasskey): Promise<void> {
    await this.transactions.run(async () => {
      await this.accounts.lockAccounts([accountId])
      // Somebody may have taken the device away a moment ago.
      if (!sessionId || (await this.isOver(sessionId))) {
        throw new DomainError('signed-out', 'This session has ended')
      }
      await this.passkeys.add(accountId, passkey)
    })
  }

  /** Whoever removes a key may have lost the device, so every other device is signed out too. */
  async removePasskey({ accountId, sessionId }: Actor, passkeyId: string): Promise<void> {
    await this.transactions.run(async () => {
      await this.accounts.lockAccounts([accountId])
      assertMayRemovePasskey(await this.passkeys.list(accountId), passkeyId)
      await this.passkeys.remove(accountId, passkeyId)
      await this.sessions.endOthers(accountId, sessionId)
      await this.live.signOut(accountId)
    })
  }

  async isOver(sessionId: string): Promise<boolean> {
    const session = await this.sessions.peek(sessionId)
    return !session || isSessionOver(session.kind, session, new Date())
  }
}

const refused = (): DomainError => new DomainError('passkey-refused', 'This passkey cannot sign in')
