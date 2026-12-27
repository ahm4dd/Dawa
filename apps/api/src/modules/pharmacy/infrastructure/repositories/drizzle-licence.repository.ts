import { Database } from '@dawa/database'
import {
  openingInterval,
  pharmacy,
  pharmacyIsActive,
  staffMembership,
} from '@dawa/database/pharmacy'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, isNull, not, sql } from 'drizzle-orm'

import type {
  LicenceRepository,
  NewPharmacy,
  RegisteredPharmacy,
} from '@/modules/pharmacy/application/ports/licence.repository.js'
import type { Change, Licence } from '@/modules/pharmacy/domain/licence.js'
import type { SQL } from 'drizzle-orm'

export const daysLeft = sql<number | null>`${pharmacy.licenceExpiresOn} - pharmacy.today()`

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7]

const toColumns = ({ number, authority, expiresOn }: Licence) => ({
  licenceNo: number,
  licenceAuthority: authority,
  licenceExpiresOn: expiresOn,
})

@Injectable()
export class DrizzleLicenceRepository implements LicenceRepository {
  constructor(private readonly database: Database) {}

  async register(
    { licence, opensAt, closesAt, ...details }: NewPharmacy,
    decidedBy: string,
  ): Promise<number> {
    const db = this.database.current
    const [row] = await db
      .insert(pharmacy)
      .values({
        ...details,
        ...toColumns(licence),
        decidedBy,
        // Two at the same time: the second one is refused, because a number is unique.
        number: sql`(SELECT coalesce(max(p.number), 0) + 1 FROM pharmacy.pharmacy p)`,
      })
      .returning({ id: pharmacy.id, number: pharmacy.number })
    if (!row) throw new Error('The pharmacy was not stored')
    await db
      .insert(openingInterval)
      .values(WEEKDAYS.map((weekday) => ({ pharmacyId: row.id, weekday, opensAt, closesAt })))
    return row.number
  }

  async list(): Promise<RegisteredPharmacy[]> {
    return this.#where()
  }

  async find(number: number): Promise<RegisteredPharmacy | undefined> {
    const [row] = await this.#where(eq(pharmacy.number, number))
    return row
  }

  async daysUntil(day: string): Promise<number> {
    const { rows } = (await this.database.current.execute(
      sql`SELECT ${day}::date - pharmacy.today() AS days`,
    )) as unknown as { rows: { days: number }[] }
    return rows[0]?.days ?? 0
  }

  async change(
    from: RegisteredPharmacy,
    { state, reason, licence }: Change,
    decidedBy: string,
  ): Promise<boolean> {
    const db = this.database.current
    // Only here: a person has read the new paper (INV-18).
    if (licence) await db.execute(sql`SELECT set_config('dawa.licence_checked', 'yes', true)`)
    const changed = await db
      .update(pharmacy)
      .set({ state, stateReason: reason, decidedBy, ...(licence && toColumns(licence)) })
      .where(
        and(
          eq(pharmacy.id, from.id),
          eq(pharmacy.state, from.state),
          sql`${pharmacy.stateReason} IS NOT DISTINCT FROM ${from.reason}`,
        ),
      )
      .returning({ id: pharmacy.id })
    if (licence) await db.execute(sql`SELECT set_config('dawa.licence_checked', '', true)`)
    return changed.length > 0
  }

  async listExpired(): Promise<string[]> {
    const rows = await this.database.current
      .select({ id: pharmacy.id })
      .from(pharmacy)
      .where(and(eq(pharmacy.state, 'VERIFIED'), not(pharmacyIsActive)))
      .orderBy(asc(pharmacy.number))
    return rows.map(({ id }) => id)
  }

  async suspendExpired(pharmacyId: string): Promise<boolean> {
    const changed = await this.database.current
      .update(pharmacy)
      .set({ state: 'SUSPENDED', stateReason: 'LICENCE_EXPIRED', decidedBy: null })
      .where(
        and(eq(pharmacy.id, pharmacyId), eq(pharmacy.state, 'VERIFIED'), not(pharmacyIsActive)),
      )
      .returning({ id: pharmacy.id })
    return changed.length > 0
  }

  async #where(condition?: SQL): Promise<RegisteredPharmacy[]> {
    const owner = this.database.current
      .select({ pharmacyId: staffMembership.pharmacyId })
      .from(staffMembership)
      .where(and(eq(staffMembership.role, 'OWNER'), isNull(staffMembership.endedAt)))
      .as('owner')
    const rows = await this.database.current
      .select({
        id: pharmacy.id,
        number: pharmacy.number,
        state: pharmacy.state,
        reason: pharmacy.stateReason,
        daysLeft,
        licenceNo: pharmacy.licenceNo,
        authority: pharmacy.licenceAuthority,
        expiresOn: pharmacy.licenceExpiresOn,
        ownerAt: owner.pharmacyId,
        decidedBy: pharmacy.decidedBy,
      })
      .from(pharmacy)
      .leftJoin(owner, eq(owner.pharmacyId, pharmacy.id))
      .where(condition)
      .orderBy(asc(pharmacy.number))
    return rows.map(({ licenceNo, authority, expiresOn, ownerAt, ...row }) => ({
      ...row,
      licence:
        licenceNo && authority && expiresOn ? { number: licenceNo, authority, expiresOn } : null,
      hasOwner: ownerAt !== null,
    }))
  }
}
