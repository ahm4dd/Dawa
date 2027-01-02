import { Database } from '@dawa/database'
import { pharmacy, staffMembership } from '@dawa/database/pharmacy'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'

import { Staff } from '@/modules/pharmacy/domain/policies/staff.js'

import type { StaffRepository } from '@/modules/pharmacy/application/ports/staff.repository.js'
import type { Member, Membership, StaffRole } from '@/shared-kernel/actor.js'
import type { SQL } from 'drizzle-orm'

const isEmployed = isNull(staffMembership.endedAt)
const membership = ({ accountId, pharmacyId }: Member): SQL | undefined =>
  and(
    eq(staffMembership.pharmacyId, pharmacyId),
    eq(staffMembership.accountId, accountId),
    isEmployed,
  )

@Injectable()
export class DrizzleStaffRepository implements StaffRepository {
  constructor(private readonly database: Database) {}

  async load(pharmacyId: string): Promise<Staff> {
    const { accountId, role, joinedAt } = staffMembership
    return new Staff(
      await this.database.current
        .select({ accountId, role, joinedAt })
        .from(staffMembership)
        .where(and(eq(staffMembership.pharmacyId, pharmacyId), isEmployed))
        .orderBy(asc(joinedAt)),
    )
  }

  async lock(pharmacyId: string): Promise<Staff | undefined> {
    const found = await this.database.current
      .select({ id: pharmacy.id })
      .from(pharmacy)
      .where(eq(pharmacy.id, pharmacyId))
      .for('no key update')
    return found.length > 0 ? this.load(pharmacyId) : undefined
  }

  async add(member: Member, role: StaffRole): Promise<void> {
    await this.database.current.insert(staffMembership).values({ ...member, role })
  }

  async changeRole(member: Member, role: StaffRole): Promise<void> {
    await this.database.current.update(staffMembership).set({ role }).where(membership(member))
  }

  async end(member: Member): Promise<void> {
    await this.database.current
      .update(staffMembership)
      .set({ endedAt: sql`now()` })
      .where(membership(member))
  }

  async listMembers(pharmacyIds: readonly string[]): Promise<Member[]> {
    if (pharmacyIds.length === 0) return []
    const { accountId, pharmacyId } = staffMembership
    return this.database.current
      .select({ accountId, pharmacyId })
      .from(staffMembership)
      .where(and(inArray(pharmacyId, [...pharmacyIds]), isEmployed))
  }

  async listWorkplaces(accountId: string): Promise<Membership[]> {
    return this.database.current
      .select({
        pharmacyId: pharmacy.id,
        pharmacyNumber: pharmacy.number,
        role: staffMembership.role,
      })
      .from(staffMembership)
      .innerJoin(pharmacy, eq(pharmacy.id, staffMembership.pharmacyId))
      .where(and(eq(staffMembership.accountId, accountId), isEmployed))
      .orderBy(asc(pharmacy.number))
  }
}
