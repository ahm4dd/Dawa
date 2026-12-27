import { Database } from '@dawa/database'
import { account, passkey, passkeyChallenge, session } from '@dawa/database/identity'
import { AuthenticationStorage } from '@nestjs/authentication'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray, lt, lte, or } from 'drizzle-orm'

import { Workplaces } from '@/modules/identity/application/ports/workplaces.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type {
  PasskeyChallengeRecord,
  PasskeyRecord,
  PasskeyStore,
  SessionRecord,
  SessionStore,
} from '@nestjs/authentication'

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: Actor
    sessionExtra: {
      /** The person as they are now. */
      readonly actor: Omit<Actor, 'sessionId' | 'confirmedAt'>
      readonly isActive: boolean
      /** Before this request. NestJS writes the new time into the session before we can look. */
      readonly lastActiveAt: Date
    }
  }
}

/** Keeps what `@nestjs/authentication` needs. Its own test suite checks this class. */
@Injectable()
export class DrizzleAuthenticationStore implements SessionStore, PasskeyStore {
  /** Anybody can ask for a challenge, so there is a limit to how many wait. */
  protected readonly maxPending: number = 10_000

  constructor(
    private readonly database: Database,
    private readonly workplaces: Workplaces,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this, passkeys: this })
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const [found] = await this.database.current
      .select({ session, kind: account.kind, name: account.name, state: account.state })
      .from(session)
      .innerJoin(account, eq(account.id, session.accountId))
      .where(eq(session.id, id))
    if (!found) return undefined
    const { accountId, lastActiveAt } = found.session
    const { kind, name, state } = found
    const memberships = kind === 'staff' ? await this.workplaces.of(accountId) : []
    return {
      ...toSession(found.session),
      extra: {
        actor: { accountId, kind, name, memberships },
        isActive: state === 'ACTIVE',
        lastActiveAt: new Date(lastActiveAt),
      },
    }
  }

  async createSession({ userId, extra: _, ...record }: SessionRecord): Promise<void> {
    await this.database.current.delete(session).where(lte(session.expiresAt, record.createdAt))
    await this.database.current.insert(session).values({ ...record, accountId: userId })
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.database.current
      .update(session)
      .set({ lastActiveAt })
      .where(and(eq(session.id, id), lt(session.lastActiveAt, lastActiveAt)))
  }

  async deleteSession(id: string): Promise<boolean> {
    const gone = await this.database.current
      .delete(session)
      .where(eq(session.id, id))
      .returning({ id: session.id })
    return gone.length > 0
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.database.current
      .select()
      .from(session)
      .where(eq(session.accountId, userId))
      .orderBy(desc(session.lastActiveAt))
    return rows.map((each) => toSession(each))
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.database.current.delete(session).where(eq(session.accountId, userId))
  }

  async savePasskeyChallenge({ userId, ...record }: PasskeyChallengeRecord): Promise<void> {
    const db = this.database.current
    await db.insert(passkeyChallenge).values({ ...record, accountId: userId })
    await db.delete(passkeyChallenge).where(lte(passkeyChallenge.expiresAt, record.createdAt))
    const tooMany = db
      .select({ id: passkeyChallenge.id })
      .from(passkeyChallenge)
      .orderBy(desc(passkeyChallenge.expiresAt), desc(passkeyChallenge.createdAt))
      .offset(this.maxPending)
    await db.delete(passkeyChallenge).where(inArray(passkeyChallenge.id, tooMany))
  }

  async consumePasskeyChallenge(id: string): Promise<PasskeyChallengeRecord | undefined> {
    const [row] = await this.database.current
      .delete(passkeyChallenge)
      .where(eq(passkeyChallenge.id, id))
      .returning()
    if (!row) return undefined
    const { accountId, userHandle, ...rest } = row
    return {
      ...rest,
      ...(accountId !== null && { userId: accountId }),
      ...(userHandle !== null && { userHandle }),
    }
  }

  async savePasskey({ userId, transports, ...record }: PasskeyRecord): Promise<void> {
    await this.database.current
      .insert(passkey)
      .values({ ...record, accountId: userId, ...(transports && { transports: [...transports] }) })
  }

  async getPasskey(id: string): Promise<PasskeyRecord | undefined> {
    const [row] = await this.database.current.select().from(passkey).where(eq(passkey.id, id))
    return row && toPasskey(row)
  }

  async listUserPasskeys(userId: string): Promise<PasskeyRecord[]> {
    const rows = await this.database.current
      .select()
      .from(passkey)
      .where(eq(passkey.accountId, userId))
      .orderBy(asc(passkey.createdAt))
    return rows.map((each) => toPasskey(each))
  }

  async touchPasskey(id: string, counter: number, usedAt: Date): Promise<boolean> {
    const isNewer = lt(passkey.counter, counter)
    const changed = await this.database.current
      .update(passkey)
      .set({ counter, lastUsedAt: usedAt })
      .where(and(eq(passkey.id, id), counter === 0 ? or(isNewer, eq(passkey.counter, 0)) : isNewer))
      .returning({ id: passkey.id })
    return changed.length > 0
  }

  async deletePasskey(id: string, userId: string): Promise<boolean> {
    const gone = await this.database.current
      .delete(passkey)
      .where(and(eq(passkey.id, id), eq(passkey.accountId, userId)))
      .returning({ id: passkey.id })
    return gone.length > 0
  }
}

/** NestJS wants missing fields to be missing, not null. */
function toSession(row: typeof session.$inferSelect): SessionRecord {
  const { accountId, mfa, metadata, ...rest } = row
  return { ...rest, userId: accountId, ...(mfa && { mfa }), ...(metadata && { metadata }) }
}

function toPasskey(row: typeof passkey.$inferSelect): PasskeyRecord {
  const { accountId, transports, lastUsedAt, ...rest } = row
  return {
    ...rest,
    userId: accountId,
    ...(transports && { transports }),
    ...(lastUsedAt && { lastUsedAt }),
  }
}
