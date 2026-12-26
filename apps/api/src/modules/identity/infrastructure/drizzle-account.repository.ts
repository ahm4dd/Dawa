import {
  acceptance,
  account,
  Database,
  invitation,
  passkey,
  patientProfile,
  pharmacy,
  session,
  staffMembership,
} from '@dawa/database'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, isNull, notExists, sql } from 'drizzle-orm'

import {
  actorColumns,
  atPharmacy,
  toActor,
  worksNow,
} from '@/modules/identity/infrastructure/actor-query.js'

import type {
  AccountRepository,
  InvitationView,
  MemberView,
  NewAccount,
  NewInvitation,
} from '@/modules/identity/application/account.repository.js'
import type { Actor, StaffRole } from '@/shared-kernel/actor.js'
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
const isEmployed = isNull(staffMembership.endedAt)

@Injectable()
export class DrizzleAccountRepository implements AccountRepository {
  constructor(private readonly database: Database) {}

  async findActor(
    accountId: string,
  ): Promise<Omit<Actor, 'sessionId' | 'confirmedAt'> | undefined> {
    const rows = await this.database.current
      .select(actorColumns)
      .from(account)
      .leftJoin(staffMembership, worksNow)
      .leftJoin(pharmacy, atPharmacy)
      .where(and(eq(account.id, accountId), eq(account.state, 'ACTIVE')))
      .orderBy(asc(pharmacy.number))
    return toActor(rows)
  }

  async addInvitation(values: NewInvitation): Promise<string> {
    const [row] = await this.database.current
      .insert(invitation)
      .values(values)
      .returning({ id: invitation.id })
    if (!row) throw new Error('The invitation was not stored')
    return row.id
  }

  async findInvitation(codeHash: string): Promise<InvitationView | undefined> {
    const [found] = await this.#open(eq(invitation.codeHash, codeHash))
    return found
  }

  async useInvitation(codeHash: string): Promise<InvitationView | undefined> {
    const [used] = await this.database.current
      .update(invitation)
      .set({ usedAt: sql`now()` })
      .where(and(eq(invitation.codeHash, codeHash), isOpen))
      .returning(shown)
    return used && { ...used, pharmacyNumber: null }
  }

  async listInvitations(pharmacyId?: string): Promise<InvitationView[]> {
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

  async revokeInvitationsFor(accountId: string): Promise<void> {
    await this.database.current
      .update(invitation)
      .set({ revokedAt: sql`now()` })
      .where(and(eq(invitation.accountId, accountId), isNull(usedAt), isNull(revokedAt)))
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

  async addMember(pharmacyId: string, accountId: string, role: StaffRole): Promise<void> {
    await this.database.current.insert(staffMembership).values({ pharmacyId, accountId, role })
  }

  async lockStaff(pharmacyId: string): Promise<boolean> {
    const found = await this.database.current
      .select({ id: pharmacy.id })
      .from(pharmacy)
      .where(eq(pharmacy.id, pharmacyId))
      .for('no key update')
    return found.length > 0
  }

  async listMembers(pharmacyId: string): Promise<MemberView[]> {
    const rows = await this.database.current
      .select({
        accountId: account.id,
        name: account.name,
        role: staffMembership.role,
        joinedAt: staffMembership.joinedAt,
      })
      .from(staffMembership)
      .innerJoin(account, eq(account.id, staffMembership.accountId))
      .where(and(eq(staffMembership.pharmacyId, pharmacyId), isEmployed))
      .orderBy(asc(staffMembership.joinedAt))
    return rows.map((row) => ({ ...row, name: row.name ?? '' }))
  }

  async changeRole(pharmacyId: string, accountId: string, role: StaffRole): Promise<void> {
    await this.database.current
      .update(staffMembership)
      .set({ role })
      .where(this.#membership(pharmacyId, accountId))
  }

  async endMembership(pharmacyId: string, accountId: string): Promise<void> {
    const db = this.database.current
    await db
      .update(staffMembership)
      .set({ endedAt: sql`now()` })
      .where(this.#membership(pharmacyId, accountId))
    const elsewhere = db
      .select({ one: sql`1` })
      .from(staffMembership)
      .where(and(eq(staffMembership.accountId, accountId), isEmployed))
    await db
      .update(account)
      .set({ state: 'SUSPENDED' })
      .where(and(eq(account.id, accountId), notExists(elsewhere)))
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

  async lockAccount(accountId: string): Promise<void> {
    await this.database.current
      .select({ id: account.id })
      .from(account)
      .where(eq(account.id, accountId))
      // Weaker than FOR UPDATE: a sign-in that is just storing its session must be able to finish.
      .for('no key update')
  }

  async endSessions(accountId: string): Promise<void> {
    await this.database.current.delete(session).where(eq(session.accountId, accountId))
  }

  async removePasskeys(accountId: string): Promise<void> {
    await this.database.current.delete(passkey).where(eq(passkey.accountId, accountId))
  }

  #membership(pharmacyId: string, accountId: string): SQL | undefined {
    return and(
      eq(staffMembership.pharmacyId, pharmacyId),
      eq(staffMembership.accountId, accountId),
      isEmployed,
    )
  }

  async #open(condition: SQL | undefined): Promise<InvitationView[]> {
    return this.database.current
      .select({ ...shown, pharmacyNumber: pharmacy.number })
      .from(invitation)
      .leftJoin(pharmacy, eq(pharmacy.id, invitation.pharmacyId))
      .where(and(isOpen, condition))
      .orderBy(desc(invitation.issuedAt))
  }
}
