import { account } from '@dawa/database/identity'
import { AuthenticationStorage } from '@nestjs/authentication'
import { authenticationStoreContract } from '@nestjs/authentication/testing'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { Workplaces } from '@/modules/identity/index.js'
import { DrizzleAuthenticationStore } from '@/modules/identity/infrastructure/repositories/drizzle-authentication-store.js'

import { bySystem, startServer } from './server.js'

import type { TestServer } from './server.js'
import type { PasskeyRecord, SessionRecord } from '@nestjs/authentication'

let server: TestServer
beforeAll(async () => {
  server = await startServer(undefined, undefined, {})
})
afterAll(async () => server.stop())

/** The test suite of NestJS invents people. Here every session and passkey belongs to an account. */
class StoreForContract extends DrizzleAuthenticationStore {
  protected override readonly maxPending = 3

  override async createSession(record: SessionRecord): Promise<void> {
    await this.#know(record.userId)
    await super.createSession({ ...record, userId: toId(record.userId) })
  }
  override async getSession(id: string): Promise<SessionRecord | undefined> {
    const found = await super.getSession(id)
    if (!found) return undefined
    const { extra: _, ...record } = found
    return fromId(record)
  }
  override listUserSessions = async (user: string): Promise<SessionRecord[]> =>
    (await super.listUserSessions(toId(user))).map(fromId)
  override deleteUserSessions = async (user: string): Promise<void> =>
    super.deleteUserSessions(toId(user))
  override savePasskeyChallenge: DrizzleAuthenticationStore['savePasskeyChallenge'] = async (
    record,
  ) =>
    super.savePasskeyChallenge({
      ...record,
      ...(record.userId && { userId: toId(record.userId) }),
    })
  override consumePasskeyChallenge: DrizzleAuthenticationStore['consumePasskeyChallenge'] = async (
    id,
  ) => {
    const found = await super.consumePasskeyChallenge(id)
    return found?.userId ? { ...found, userId: `user-${found.userId}` } : found
  }
  override async savePasskey(record: PasskeyRecord): Promise<void> {
    await this.#know(record.userId)
    await bySystem(server, async () =>
      super.savePasskey({ ...record, userId: toId(record.userId) }),
    )
  }
  override async getPasskey(id: string): Promise<PasskeyRecord | undefined> {
    const found = await super.getPasskey(id)
    return found && fromId(found)
  }
  override listUserPasskeys = async (user: string): Promise<PasskeyRecord[]> =>
    (await super.listUserPasskeys(toId(user))).map(fromId)
  override deletePasskey = async (id: string, user: string): Promise<boolean> =>
    bySystem(server, async () => super.deletePasskey(id, toId(user)))

  async #know(user: string): Promise<void> {
    await bySystem(server, async () =>
      server.database.current
        .insert(account)
        .values({ id: toId(user), kind: 'staff', name: 'Contract' })
        .onConflictDoNothing(),
    )
  }
}
const toId = (user: string): string => user.replace('user-', '')
const fromId = <T extends { userId: string }>(record: T): T => ({
  ...record,
  userId: `user-${record.userId}`,
})

describe('the store keeps the contract of @nestjs/authentication', () => {
  const cases = authenticationStoreContract(
    async () => {
      await server.database.current.execute(
        sql`TRUNCATE identity.session, identity.passkey, identity.passkey_challenge`,
      )
      const store = new StoreForContract(
        server.database,
        server.app.get(Workplaces),
        new AuthenticationStorage(),
      )
      return { sessions: store, passkeys: store }
    },
    {
      contracts: ['sessions', 'passkeys'],
      maxPending: 3,
      // The embedded database does one thing at a time.
      concurrent: Boolean(process.env['TEST_DATABASE_URL']),
    },
  )
  it.each(cases)('$name', async ({ run }) => {
    await expect(run()).resolves.toBeUndefined()
  })
})
