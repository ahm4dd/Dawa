import { Database } from '@dawa/database'
import { Injectable } from '@nestjs/common'
import { sql } from 'drizzle-orm'

import { ActingContext } from './acting.js'

import type { Acting } from './acting.js'
import type { AccountKind } from '@/shared-kernel/actor.js'
import type { Executor } from '@dawa/database'

export type SignInEvent =
  | 'signed-in'
  | 'signed-out'
  | 'signed-out-everywhere'
  | 'confirmed'
  | 'sign-in-refused'
  | 'join-refused'
  | 'confirm-refused'

/** Tells the database who acts, until the transaction ends. */
export async function sayWhoActs(transaction: Executor, acting: Acting): Promise<void> {
  const { type, accountId, pharmacyId, channel, correlationId } = acting
  await transaction.execute(
    sql`SELECT audit.act_as(${type}, ${accountId}::uuid, ${pharmacyId}::uuid, ${channel}, ${correlationId}::uuid)`,
  )
}

/**
 * Records what changes no row of its own, such as signing in. Everything else is recorded by the
 * triggers of the database (ADR-0016).
 */
@Injectable()
export class AuditLog {
  constructor(
    private readonly database: Database,
    private readonly context: ActingContext,
  ) {}

  /** Inside a transaction: somebody has just proved who they are, so from now on they act. */
  async actAs({ accountId, kind }: { accountId: string; kind: AccountKind }): Promise<void> {
    const before = this.context.current()
    if (!before) throw new Error('Nobody was acting')
    await sayWhoActs(this.database.current, { ...before, type: kind, accountId })
  }

  /** Joins the transaction that is running, so that both are stored or neither. */
  async signIn(
    event: SignInEvent,
    accountId?: string,
    details?: Readonly<Record<string, string>>,
  ): Promise<void> {
    await this.#write(event, 'account', accountId, details)
  }

  /** Reading the audit record is itself on record (FR-AUD-005). */
  async searched(details: Readonly<Record<string, string>>, accountId?: string): Promise<void> {
    await this.#write('searched', 'audit', accountId, details)
  }

  async #write(
    action: string,
    entity: 'account' | 'audit',
    accountId: string | undefined,
    details: Readonly<Record<string, string>> | undefined,
  ): Promise<void> {
    const text = details ? JSON.stringify(details) : null
    await this.database.transaction(async () => {
      await this.database.current.execute(
        sql`SELECT audit.write_event(${action}, ${entity}, ${accountId ?? null}::uuid, ${text}::jsonb)`,
      )
    })
  }
}
