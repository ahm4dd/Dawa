import { Injectable } from '@nestjs/common'

import { AuditLog } from '@/app/audit/audit-log.js'
import { LiveService } from '@/app/live/live.service.js'
import { AccountRepository } from '@/modules/identity/application/ports/account.repository.js'
import { Passkeys } from '@/modules/identity/application/ports/passkeys.js'
import { Sessions } from '@/modules/identity/application/ports/sessions.js'
import { assertMayRemovePasskey } from '@/modules/identity/domain/policies/own-passkeys.js'
import { isSessionOver } from '@/modules/identity/domain/policies/session-limits.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { SignInEvent } from '@/app/audit/audit-log.js'
import type { SessionWatch } from '@/app/live/session-watch.js'
import type {
  CreatedPasskey,
  OwnPasskey,
  PasskeyQuestion,
  UsedPasskey,
} from '@/modules/identity/application/ports/passkeys.js'
import type { Place } from '@/modules/identity/application/ports/sessions.js'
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
    private readonly audit: AuditLog,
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
    let accountId: string | undefined
    const isSignedIn = await this.#recordRefusal(
      'sign-in-refused',
      async () => {
        accountId = await this.passkeys.prove(passkey)
        const person = accountId && (await this.accounts.findActive(accountId))
        // Not an error in here: the challenge must stay used.
        if (!person) {
          await this.audit.signIn('sign-in-refused', accountId, { reason: 'passkey-refused' })
          return false
        }
        assertAddress(person.kind)
        await this.audit.actAs(person)
        await this.sessions.start(person.accountId, 'passkey')
        await this.audit.signIn('signed-in', accountId, { method: 'passkey' })
        return true
      },
      () => accountId,
    )
    if (!isSignedIn) throw refused()
  }

  /** In one transaction, so that nobody can take the new device away between the two. */
  async byJoining(join: () => Promise<string>): Promise<void> {
    await this.#recordRefusal('join-refused', async () => {
      const accountId = await join()
      await this.sessions.start(accountId, 'invitation')
      await this.audit.signIn('signed-in', accountId, { method: 'invitation' })
    })
  }

  async signOut({ accountId }: Actor): Promise<void> {
    await this.transactions.run(async () => {
      await this.sessions.end()
      await this.audit.signIn('signed-out', accountId)
      await this.live.signOut(accountId)
    })
  }

  async signOutEverywhere({ accountId }: Actor): Promise<void> {
    await this.transactions.run(async () => {
      await this.sessions.endAll(accountId)
      await this.audit.signIn('signed-out-everywhere', accountId)
      await this.live.signOut(accountId)
    })
  }

  async places({ accountId, kind }: Actor): Promise<Place[]> {
    const sessions = await this.sessions.list(accountId)
    return sessions.filter((session) => !isSessionOver(kind, session, new Date()))
  }

  async endPlace({ accountId }: Actor, sessionId: string): Promise<void> {
    await this.transactions.run(async () => {
      if (!(await this.sessions.endOne(accountId, sessionId))) {
        throw new DomainError('not-found', 'No such session')
      }
      await this.audit.signIn('signed-out', accountId, { place: 'another' })
      await this.live.signOut(accountId)
    })
  }

  async confirmOptions({ accountId }: Actor): Promise<PasskeyQuestion> {
    return this.passkeys.ask(accountId)
  }

  /** Proves again that it is this person, and gives the session a new token. */
  async confirm({ accountId, sessionId }: Actor, passkey: UsedPasskey): Promise<void> {
    // In one transaction, for the same reason as signing in.
    const isRenewed = await this.transactions.run(async () => {
      const proven = await this.passkeys.prove(passkey, accountId)
      const done =
        proven !== undefined &&
        sessionId !== null &&
        (await this.sessions.renew(sessionId, new Date()))
      await this.audit.signIn(done ? 'confirmed' : 'confirm-refused', accountId)
      return done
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

  /** An error undoes the transaction, so the refusal is recorded in one of its own. */
  async #recordRefusal<T>(
    event: SignInEvent,
    work: () => Promise<T>,
    accountId?: () => string | undefined,
  ): Promise<T> {
    try {
      return await this.transactions.run(work)
    } catch (error) {
      if (error instanceof DomainError) {
        await this.audit.signIn(event, accountId?.(), { reason: error.code })
      }
      throw error
    }
  }

  async isOver(sessionId: string): Promise<boolean> {
    const session = await this.sessions.peek(sessionId)
    return !session || isSessionOver(session.kind, session, new Date())
  }
}

const refused = (): DomainError => new DomainError('passkey-refused', 'This passkey cannot sign in')
