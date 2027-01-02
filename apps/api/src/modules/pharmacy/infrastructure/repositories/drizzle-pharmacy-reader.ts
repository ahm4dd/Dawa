import { Database } from '@dawa/database'
import {
  openingInterval,
  pharmacy,
  pharmacyCard,
  pharmacyIsActive,
  staffMembership,
} from '@dawa/database/pharmacy'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, exists, isNull, not, sql } from 'drizzle-orm'

import { daysLeft, paperColumns, toLicence, toPapers } from './pharmacy-sql.js'

import type {
  OwnPharmacy,
  PharmacyReader,
  RegisteredPharmacy,
} from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import type { SQL } from 'drizzle-orm'

@Injectable()
export class DrizzlePharmacyReader implements PharmacyReader {
  constructor(private readonly database: Database) {}

  async list(): Promise<RegisteredPharmacy[]> {
    return this.#where()
  }

  async find(number: number): Promise<RegisteredPharmacy | undefined> {
    const [row] = await this.#where(eq(pharmacy.number, number))
    return row
  }

  async findOwn(pharmacyId: string): Promise<OwnPharmacy | undefined> {
    const [row] = await this.database.current
      .select({
        ...pharmacyCard,
        pausedAt: pharmacy.pausedAt,
        pausedUntil: pharmacy.pausedUntil,
        standing: { state: pharmacy.state, reason: pharmacy.stateReason, daysLeft },
        licenceExpiresOn: pharmacy.licenceExpiresOn,
      })
      .from(pharmacy)
      .where(eq(pharmacy.id, pharmacyId))
    return row
  }

  async listExpired(): Promise<string[]> {
    const rows = await this.database.current
      .select({ id: pharmacy.id })
      .from(pharmacy)
      .where(and(eq(pharmacy.state, 'VERIFIED'), not(pharmacyIsActive)))
      .orderBy(asc(pharmacy.number))
    return rows.map(({ id }) => id)
  }

  async daysUntil(day: string): Promise<number> {
    const { rows } = (await this.database.current.execute(
      sql`SELECT ${day}::date - pharmacy.today() AS days`,
    )) as unknown as { rows: { days: number }[] }
    return rows[0]?.days ?? 0
  }

  async #where(condition?: SQL): Promise<RegisteredPharmacy[]> {
    const owner = this.database.current
      .select({ pharmacyId: staffMembership.pharmacyId })
      .from(staffMembership)
      .where(and(eq(staffMembership.role, 'OWNER'), isNull(staffMembership.endedAt)))
      .as('owner')
    const rows = await this.database.current
      .select({
        ...pharmacyCard,
        state: pharmacy.state,
        reason: pharmacy.stateReason,
        daysLeft,
        licenceNo: pharmacy.licenceNo,
        authority: pharmacy.licenceAuthority,
        expiresOn: pharmacy.licenceExpiresOn,
        papers: paperColumns,
        decidedBy: pharmacy.decidedBy,
        ownerAt: owner.pharmacyId,
        hasHours: exists(
          this.database.current
            .select({ one: sql`1` })
            .from(openingInterval)
            .where(eq(openingInterval.pharmacyId, pharmacy.id)),
        ).mapWith(Boolean),
      })
      .from(pharmacy)
      .leftJoin(owner, eq(owner.pharmacyId, pharmacy.id))
      .where(condition)
      .orderBy(asc(pharmacy.number))
    return rows.map(({ licenceNo, authority, expiresOn, papers, ownerAt, ...row }) => ({
      ...row,
      licence: toLicence(licenceNo, authority, expiresOn),
      papers: toPapers(papers),
      hasOwner: ownerAt !== null,
    }))
  }
}
