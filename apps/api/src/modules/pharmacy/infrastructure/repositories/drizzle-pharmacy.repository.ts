import { Database } from '@dawa/database'
import { openingInterval, pharmacy } from '@dawa/database/pharmacy'
import { Injectable } from '@nestjs/common'
import { and, eq, sql } from 'drizzle-orm'

import { Pharmacy } from '@/modules/pharmacy/domain/aggregates/pharmacy.js'

import { daysLeft, paperColumns, toLicence, toPapers } from './pharmacy-sql.js'

import type { TradeName } from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import type {
  NewPharmacy,
  PharmacyRepository,
  PublicDetails,
} from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import type { Licence } from '@/modules/pharmacy/domain/policies/licence.js'
import type { Papers } from '@/modules/pharmacy/domain/policies/papers.js'
import type { Pause } from '@/modules/pharmacy/domain/policies/pause.js'
import type { Member } from '@/shared-kernel/actor.js'
import type { AnyColumn, SQL } from 'drizzle-orm'

/** Later than every earlier decision, also after waiting for the lock. `now()` would not be. */
const NOW = sql`clock_timestamp()`
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7]

const toColumns = ({ number, authority, expiresOn }: Licence) => ({
  licenceNo: number,
  licenceAuthority: authority,
  licenceExpiresOn: expiresOn,
})

const toPaperColumns = ({ syndicateNumber, ...papers }: Papers) => ({
  ...papers,
  syndicateNo: syndicateNumber,
})

const toNameColumns = (name: TradeName) => ({
  tradeNameCkb: name.ckb,
  tradeNameAr: name.ar,
  tradeNameEn: name.en,
})

/** Also when both are empty: the first pharmacies have no licence. */
const isStill = (column: AnyColumn, value: string | number | null): SQL =>
  sql`${column} IS NOT DISTINCT FROM ${value}`

@Injectable()
export class DrizzlePharmacyRepository implements PharmacyRepository {
  constructor(private readonly database: Database) {}

  async register(
    { name, licence, papers, hours, ...details }: NewPharmacy,
    decidedBy: string,
  ): Promise<{ id: string; number: number }> {
    const db = this.database.inTransaction
    // One after the other, so that two at the same time do not get the same number.
    await db.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('pharmacy.number', 0))`)
    const [row] = await db
      .insert(pharmacy)
      .values({
        ...details,
        ...toNameColumns(name),
        ...toColumns(licence),
        ...toPaperColumns(papers),
        decidedBy,
        decidedAt: NOW,
        number: sql`(SELECT coalesce(max(p.number), 0) + 1 FROM pharmacy.pharmacy p)`,
      })
      .returning({ id: pharmacy.id, number: pharmacy.number })
    if (!row) throw new Error('The pharmacy was not stored')
    if (hours) {
      await db
        .insert(openingInterval)
        .values(WEEKDAYS.map((weekday) => ({ pharmacyId: row.id, weekday, ...hours })))
    }
    return row
  }

  async load(number: number): Promise<Pharmacy | undefined> {
    return this.#where(eq(pharmacy.number, number))
  }

  async loadById(pharmacyId: string): Promise<Pharmacy | undefined> {
    return this.#where(eq(pharmacy.id, pharmacyId))
  }

  async save(changed: Pharmacy): Promise<boolean> {
    const { changes } = changed
    if (!changes) return true
    const { from, to } = changes
    const db = this.database.inTransaction
    const renewed = to.licence === from.licence ? null : to.licence
    const corrected = to.papers === from.papers ? null : to.papers
    const isChecked = renewed !== null || corrected !== null
    // Only here: a person has read the new paper (INV-18).
    if (isChecked) await db.execute(sql`SELECT set_config('dawa.licence_checked', 'yes', true)`)
    const saved = await db
      .update(pharmacy)
      .set({
        state: to.state,
        stateReason: to.reason,
        decidedBy: to.decidedBy,
        decidedAt: NOW,
        ...(renewed && toColumns(renewed)),
        ...(corrected && toPaperColumns(corrected)),
      })
      .where(
        and(
          eq(pharmacy.id, changed.id),
          eq(pharmacy.state, from.state),
          isStill(pharmacy.stateReason, from.reason),
          isStill(pharmacy.licenceNo, from.licence?.number ?? null),
          isStill(pharmacy.licenceAuthority, from.licence?.authority ?? null),
          isStill(pharmacy.licenceExpiresOn, from.licence?.expiresOn ?? null),
          ...(Object.keys(paperColumns) as (keyof Papers)[]).map((name) =>
            isStill(paperColumns[name], from.papers?.[name] ?? null),
          ),
        ),
      )
      .returning({ id: pharmacy.id })
    if (isChecked) await db.execute(sql`SELECT set_config('dawa.licence_checked', '', true)`)
    if (saved.length === 0) return false
    changed.markStored()
    return true
  }

  async changeDetails(pharmacyId: string, { name, ...details }: PublicDetails): Promise<boolean> {
    const wanted = { ...details, ...toNameColumns(name) }
    const isSame = (Object.keys(wanted) as (keyof typeof wanted)[]).map((column) =>
      isStill(pharmacy[column], wanted[column]),
    )
    // Otherwise a second tap would be news for every patient.
    const changed = await this.database.inTransaction
      .update(pharmacy)
      .set(wanted)
      .where(and(eq(pharmacy.id, pharmacyId), sql`NOT (${and(...isSame)})`))
      .returning({ id: pharmacy.id })
    return changed.length > 0
  }

  async setPause({ pharmacyId, accountId }: Member, pause: Pause): Promise<boolean> {
    const changed = await this.database.current
      .update(pharmacy)
      .set({ ...pause, pausedBy: pause.pausedAt && accountId })
      .where(eq(pharmacy.id, pharmacyId))
      .returning({ id: pharmacy.id })
    return changed.length > 0
  }

  async #where(condition: SQL): Promise<Pharmacy | undefined> {
    const [row] = await this.database.inTransaction
      .select({
        id: pharmacy.id,
        number: pharmacy.number,
        state: pharmacy.state,
        reason: pharmacy.stateReason,
        daysLeft,
        licenceNo: pharmacy.licenceNo,
        authority: pharmacy.licenceAuthority,
        expiresOn: pharmacy.licenceExpiresOn,
        decidedBy: pharmacy.decidedBy,
        papers: paperColumns,
      })
      .from(pharmacy)
      .where(condition)
    if (!row) return undefined
    const { licenceNo, authority, expiresOn, papers, ...rest } = row
    const licence = toLicence(licenceNo, authority, expiresOn)
    return new Pharmacy({ ...rest, licence, papers: toPapers(papers) })
  }
}
