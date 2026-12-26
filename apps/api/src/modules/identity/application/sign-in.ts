import {
  AuthenticationStorage,
  PasskeyError,
  PasskeyService,
  SessionService,
  SignInService,
} from '@nestjs/authentication'
import { Injectable } from '@nestjs/common'

import { LiveService } from '@/app/live/live.service.js'
import { AccountRepository } from '@/modules/identity/application/account.repository.js'
import { isSessionOver } from '@/modules/identity/domain/session-limits.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { SessionWatch } from '@/app/live/session-watch.js'
import type { AccountKind, Actor } from '@/shared-kernel/actor.js'
import type {
  PasskeyAuthenticationOptions,
  PasskeyAuthenticationResponse,
  PasskeyRecord,
  PasskeyRegistrationOptions,
  PasskeyRegistrationResponse,
  SessionRecord,
} from '@nestjs/authentication'

/** The key in a session's metadata for the last use of the passkey (NFR-SEC-13). */
export const CONFIRMED_AT = 'confirmedAt'

/** Signing in and out, and what a person has for it: passkeys and sessions (ADR-0025). */
@Injectable()
export class SignIn implements SessionWatch {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly passkeys: PasskeyService,
    private readonly signIns: SignInService,
    private readonly sessions: SessionService,
    private readonly storage: AuthenticationStorage,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
  ) {}

  async options(): Promise<PasskeyAuthenticationOptions> {
    return this.passkeys.authenticationOptions()
  }

  /**
   * One answer for every reason to refuse. `assertAddress` gets the kind of account and refuses
   * people who are at the address of others.
   */
  async withPasskey(
    passkey: PasskeyAuthenticationResponse,
    assertAddress: (kind: AccountKind) => void,
  ): Promise<void> {
    // In one transaction: the passkey stays locked until the session exists, so whoever takes the
    // passkey away also ends this session.
    const isSignedIn = await this.transactions.run(async () => {
      const proven = await this.passkeys.verifyAuthentication(passkey)
      const person = proven && (await this.accounts.findActor(proven.userId))
      // Not an error in here: the challenge must stay used.
      if (!person) return false
      assertAddress(person.kind)
      await this.signIns.signIn(person.accountId, { method: 'passkey' })
      return true
    })
    if (!isSignedIn) throw refused()
  }

  /** In one transaction, so that nobody can take the new device away between the two. */
  async byJoining(join: () => Promise<string>): Promise<void> {
    await this.transactions.run(async () => {
      await this.signIns.signIn(await join(), { method: 'invitation' })
    })
  }

  async signOut({ accountId }: Actor): Promise<void> {
    await this.signIns.signOut()
    await this.live.signOut(accountId)
  }

  async signOutEverywhere({ accountId }: Actor): Promise<void> {
    await this.signIns.signOutEverywhere(accountId)
    await this.live.signOut(accountId)
  }

  async places({ accountId, kind }: Actor): Promise<SessionRecord[]> {
    const sessions = await this.sessions.list(accountId)
    return sessions.filter((session) => !isSessionOver(kind, session, new Date()))
  }

  async endPlace({ accountId }: Actor, sessionId: string): Promise<void> {
    if (!(await this.sessions.revoke(sessionId, { userId: accountId }))) {
      throw new DomainError('not-found', 'No such session')
    }
    await this.live.signOut(accountId)
  }

  async confirmOptions({ accountId }: Actor): Promise<PasskeyAuthenticationOptions> {
    return this.passkeys.authenticationOptions({ userId: accountId })
  }

  /** Proves again that it is this person, and gives the session a new token. */
  async confirm(
    { accountId }: Actor,
    session: SessionRecord,
    passkey: PasskeyAuthenticationResponse,
  ): Promise<void> {
    // In one transaction, for the same reason as signing in.
    const isRenewed = await this.transactions.run(async () => {
      const metadata = { ...session.metadata, [CONFIRMED_AT]: new Date().toISOString() }
      const proven = await this.passkeys.verifyAuthentication(passkey, { userId: accountId })
      return proven !== null && (await this.signIns.rotateSession({ metadata })) !== null
    })
    if (!isRenewed) throw refused()
  }

  async ownPasskeys({ accountId }: Actor): Promise<PasskeyRecord[]> {
    return this.passkeys.listPasskeys(accountId)
  }

  async newPasskeyOptions({ accountId, name }: Actor): Promise<PasskeyRegistrationOptions> {
    return this.passkeys.registrationOptions({ id: accountId, name: name ?? 'Dawa' })
  }

  async addPasskey(
    { accountId, sessionId }: Actor,
    passkey: PasskeyRegistrationResponse,
  ): Promise<void> {
    await this.transactions.run(async () => {
      await this.accounts.lockAccount(accountId)
      // Somebody may have taken the device away a moment ago.
      if (!sessionId || (await this.isOver(sessionId))) {
        throw new DomainError('signed-out', 'This session has ended')
      }
      try {
        await this.passkeys.verifyRegistration(accountId, passkey)
      } catch (error) {
        if (!(error instanceof PasskeyError)) throw error
        throw new DomainError('passkey-refused', error.reason)
      }
    })
  }

  async removePasskey({ accountId }: Actor, passkeyId: string): Promise<void> {
    await this.transactions.run(async () => {
      await this.accounts.lockAccount(accountId)
      const own = await this.passkeys.listPasskeys(accountId)
      if (!own.some(({ id }) => id === passkeyId)) {
        throw new DomainError('not-found', 'No such passkey')
      }
      if (own.length === 1) {
        throw new DomainError('last-passkey', 'Without a passkey nobody could sign in again')
      }
      await this.passkeys.removePasskey(accountId, passkeyId)
    })
  }

  /** Reads the store directly, because asking NestJS would count as activity. */
  async isOver(sessionId: string): Promise<boolean> {
    const session = await this.storage.sessions.getSession(sessionId)
    return !session?.extra?.isActive || isSessionOver(session.extra.actor.kind, session, new Date())
  }
}

const refused = (): DomainError => new DomainError('passkey-refused', 'This passkey cannot sign in')
