import { AuthenticationStorage, SessionService, SignInService } from '@nestjs/authentication'
import { Injectable } from '@nestjs/common'

import { CONFIRMED_AT } from '@/modules/identity/application/ports/sessions.js'

import type { Place, Sessions } from '@/modules/identity/application/ports/sessions.js'
import type { SessionTimes } from '@/modules/identity/domain/policies/session-limits.js'
import type { AccountKind } from '@/shared-kernel/actor.js'

/** Sessions with `@nestjs/authentication`, which also reads and sets the cookie. */
@Injectable()
export class NestSessions implements Sessions {
  constructor(
    private readonly signIns: SignInService,
    private readonly sessions: SessionService,
    private readonly storage: AuthenticationStorage,
  ) {}

  async start(accountId: string, method: 'passkey' | 'invitation'): Promise<void> {
    await this.signIns.signIn(accountId, { method })
  }

  async end(): Promise<void> {
    await this.signIns.signOut()
  }

  async endAll(accountId: string): Promise<void> {
    await this.signIns.signOutEverywhere(accountId)
  }

  async endOthers(accountId: string, sessionId: string | null): Promise<void> {
    await this.sessions.revokeAll(accountId, sessionId === null ? {} : { except: sessionId })
  }

  async endOne(accountId: string, sessionId: string): Promise<boolean> {
    return this.sessions.revoke(sessionId, { userId: accountId })
  }

  async list(accountId: string): Promise<Place[]> {
    const sessions = await this.sessions.list(accountId)
    return sessions.map(({ id, createdAt, lastActiveAt, metadata }) => ({
      id,
      createdAt,
      lastActiveAt,
      device: typeof metadata?.['device'] === 'string' ? metadata['device'] : null,
    }))
  }

  async renew(sessionId: string, confirmedAt: Date): Promise<boolean> {
    const session = await this.storage.sessions.getSession(sessionId)
    if (!session) return false
    const metadata = { ...session.metadata, [CONFIRMED_AT]: confirmedAt.toISOString() }
    return (await this.signIns.rotateSession({ metadata })) !== null
  }

  /** Reads the store directly, because asking NestJS would count as activity. */
  async peek(sessionId: string): Promise<(SessionTimes & { kind: AccountKind }) | undefined> {
    const session = await this.storage.sessions.getSession(sessionId)
    if (!session?.extra?.isActive) return undefined
    const { createdAt, lastActiveAt, extra } = session
    return { createdAt, lastActiveAt, kind: extra.actor.kind }
  }
}
