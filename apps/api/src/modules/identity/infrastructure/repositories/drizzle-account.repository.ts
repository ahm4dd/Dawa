import { Database } from '@dawa/database'
import {
  acceptance,
  account,
  invitation,
  passkey,
  patientProfile,
  session,
} from '@dawa/database/identity'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'

import type {
  AccountRepository,
  Invitation,
  KnownAccount,
  NewAccount,
  NewInvitation,
} from '@/modules/identity/application/ports/account.repository.js'
import type { SQL } from 'drizzle-orm'

const { usedAt, revokedAt } = invitation
/** Never the hash of the code, and not who has issued it. */
const shown = {
  id: invitation.id,
  purpose: invitation.purpose,
  kind: invitation.kind,
  accountId: invitation.accountId,
  name: invitation.name,
  role: invitation.role,
  pharmacyId: invitation.pharmacyId,
  issuedAt: invitation.issuedAt,
  expiresAt: invitation.expiresAt,
}
const isOpen = and(isNull(usedAt), isNull(revokedAt), sql`${invitation.expiresAt} > now()`)
const known = { accountId: account.id, kind: account.kind, name: account.name }

@Injectable()
export class DrizzleAccountRepository implements AccountRepository {
  constructor(private readonly database: Database) {}

  async findActive(accountId: string): Promise<KnownAccount | undefined> {
    const [found] = await this.database.current
      .select(known)
      .from(account)
      .where(and(eq(account.id, accountId), eq(account.state, 'ACTIVE')))
    return found
  }

  async listNames(accountIds: readonly string[]): Promise<ReadonlyMap<string, string>> {
    if (accountIds.length === 0) return new Map()
    const rows = await this.database.current
      .select(known)
      .from(account)
      .where(inArray(account.id, [...accountIds]))
    return new Map(rows.map(({ accountId, name }) => [accountId, name ?? '']))
  }

  async addInvitation(values: NewInvitation): Promise<string> {
    const [row] = await this.database.current
      .insert(invitation)
      .values(values)
      .returning({ id: invitation.id })
    if (!row) throw new Error('The invitation was not stored')
    return row.id
  }

  async findInvitation(codeHash: string): Promise<Invitation | undefined> {
    const [found] = await this.#open(eq(invitation.codeHash, codeHash))
    return found
  }

  async useInvitation(codeHash: string): Promise<Invitation | undefined> {
    const [used] = await this.database.current
      .update(invitation)
      .set({ usedAt: sql`now()` })
      .where(and(eq(invitation.codeHash, codeHash), isOpen))
      .returning(shown)
    return used
  }

  async listInvitations(pharmacyId?: string): Promise<Invitation[]> {
    return this.#open(pharmacyId ? eq(invitation.pharmacyId, pharmacyId) : undefined)
  }

  async revokeInvitation(id: string, pharmacyId?: string): Promise<boolean> {
    const revoked = await this.database.current
      .update(invitation)
      .set({ revokedAt: sql`now()` })
      .where(
        and(
          eq(invitation.id, id),
          isOpen,
          pharmacyId ? eq(invitation.pharmacyId, pharmacyId) : undefined,
        ),
      )
      .returning({ id: invitation.id })
    return revoked.length > 0
  }

  async revokeInvitationsOf(accountId: string): Promise<void> {
    await this.database.current
      .update(invitation)
      .set({ revokedAt: sql`now()` })
      .where(
        and(
          or(eq(invitation.accountId, accountId), eq(invitation.issuedBy, accountId)),
          isNull(usedAt),
          isNull(revokedAt),
        ),
      )
  }

  async addAccount({ id, kind, name }: NewAccount): Promise<void> {
    await this.database.current.insert(account).values({ id, kind, name })
    if (kind !== 'patient') return
    await this.database.current
      .insert(patientProfile)
      .values({ accountId: id, confirmedAdultAt: sql`now()` })
  }

  async addAcceptances(accountId: string, versions: Record<string, string>): Promise<void> {
    const { privacy = '', terms = '' } = versions
    await this.database.current
      .insert(acceptance)
      .values([
        { accountId, document: 'privacy', version: privacy },
        { accountId, document: 'terms', version: terms },
      ])
      // The first time counts, for example when somebody gets a new device.
      .onConflictDoNothing()
  }

  async suspend(accountId: string): Promise<void> {
    await this.database.current
      .update(account)
      .set({ state: 'SUSPENDED' })
      .where(eq(account.id, accountId))
  }

  async listAdministrators(): Promise<{ accountId: string; name: string }[]> {
    const rows = await this.database.current
      .select({ accountId: account.id, name: account.name })
      .from(account)
      .where(and(eq(account.kind, 'admin'), eq(account.state, 'ACTIVE')))
      .orderBy(asc(account.createdAt))
    return rows.map((row) => ({ ...row, name: row.name ?? '' }))
  }

  async hasDemoAccounts(): Promise<boolean> {
    const found = await this.database.current
      .select({ id: account.id })
      .from(account)
      .where(eq(account.isDemo, true))
      .limit(1)
    return found.length > 0
  }

  async lockAccounts(accountIds: readonly string[]): Promise<void> {
    await this.database.current
      .select({ id: account.id })
      .from(account)
      .where(inArray(account.id, [...accountIds]))
      // Always in the same order, so that two people never wait for each other.
      .orderBy(asc(account.id))
      // Weaker than FOR UPDATE: a sign-in that is just storing its session must be able to finish.
      .for('no key update')
  }

  async endSessions(accountId: string): Promise<void> {
    await this.database.current.delete(session).where(eq(session.accountId, accountId))
  }

  async removePasskeys(accountId: string): Promise<void> {
    await this.database.current.delete(passkey).where(eq(passkey.accountId, accountId))
  }

  async #open(condition: SQL | undefined): Promise<Invitation[]> {
    return this.database.current
      .select(shown)
      .from(invitation)
      .where(and(isOpen, condition))
      .orderBy(desc(invitation.issuedAt))
  }
}
