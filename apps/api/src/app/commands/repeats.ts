import { createHash } from 'node:crypto'

import { Database } from '@dawa/database'
import { command } from '@dawa/database/kernel'
import { Injectable } from '@nestjs/common'
import { and, eq, sql } from 'drizzle-orm'

import { DomainError } from '@/shared-kernel/domain-error.js'

export interface Command {
  readonly accountId: string
  /** Chosen by the browser, once for each thing that the person wants. */
  readonly key: string
  readonly address: string
  readonly body: unknown
}

/** Remembers for a day what was done for a key (NFR-REL-03, SAD §10.5). */
@Injectable()
export class Repeats {
  constructor(private readonly database: Database) {}

  /**
   * Does the work, or returns what it returned the first time. All in one transaction: if the work
   * is refused, nothing is remembered and the key can be used again. Two at the same moment wait
   * for each other at the primary key.
   */
  async once<T>({ accountId, key, address, body }: Command, work: () => Promise<T>): Promise<T> {
    const fingerprint = createHash('sha256')
      .update(JSON.stringify([address, body]))
      .digest()
    return this.database.transaction(async () => {
      const db = this.database.current
      const isThis = and(eq(command.accountId, accountId), eq(command.key, key))
      const [first] = await db
        .insert(command)
        .values({ accountId, key, fingerprint })
        .onConflictDoNothing()
        .returning({ key: command.key })
      if (first) {
        const answer = await work()
        await db.update(command).set({ answer }).where(isThis)
        return answer
      }
      const [before] = await db
        .select({
          answer: command.answer,
          isSame: sql<boolean>`${command.fingerprint} = ${fingerprint}`,
        })
        .from(command)
        .where(isThis)
      if (!before?.isSame) {
        throw new DomainError('key-used', 'This key was used for something else')
      }
      return before.answer as T
    })
  }

  /** Nobody repeats a command after a day. */
  async forget(): Promise<void> {
    await this.database.current
      .delete(command)
      .where(sql`${command.createdAt} < now() - interval '24 hours'`)
  }
}
