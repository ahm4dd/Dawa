import { Database } from '@dawa/database'
import { request } from '@dawa/database/discovery'
import { account, patientProfile } from '@dawa/database/identity'
import {
  openingInterval,
  pharmacy,
  pharmacyName,
  scheduleException,
  staffMembership,
} from '@dawa/database/pharmacy'
import { reservation } from '@dawa/database/reservation'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, inArray, isNull, like, notExists, sql } from 'drizzle-orm'

import {
  DEMO_NAMES,
  SAMPLE_HOURS,
  SAMPLE_LICENCE,
  SAMPLE_PAPERS,
  SAMPLE_PHARMACIES,
} from '@/modules/demo/domain/policies/sample-data.js'

import type { DemoData, DemoRole } from '@/modules/demo/application/ports/demo-data.js'
import type { NamedPharmacy } from '@/modules/pharmacy/index.js'
import type { Actor } from '@/shared-kernel/actor.js'

@Injectable()
export class DrizzleDemoData implements DemoData {
  /** Patients that are known to have an account, so that not every request has to look. */
  readonly #patients = new Set<string>()

  constructor(private readonly database: Database) {}

  async addSamples(): Promise<void> {
    const db = this.database.current
    await this.#describeSamples()
    // Only once, so that a restart does not undo what an administrator has decided.
    await db.execute(sql`SELECT set_config('dawa.licence_checked', 'yes', true)`)
    const added = await db
      .update(pharmacy)
      .set({
        state: 'VERIFIED',
        licenceNo: sql`${SAMPLE_LICENCE.prefix}::text || ${pharmacy.number}`,
        licenceAuthority: SAMPLE_LICENCE.authority,
        licenceExpiresOn: SAMPLE_LICENCE.expiresOn,
        ...SAMPLE_PAPERS,
      })
      .where(
        and(
          inArray(
            pharmacy.number,
            SAMPLE_PHARMACIES.map(({ number }) => number),
          ),
          eq(pharmacy.state, 'PENDING'),
          isNull(pharmacy.licenceNo),
        ),
      )
      .returning({ id: pharmacy.id })
    await this.#openAlways(added.map(({ id }) => id))
  }

  /** What patients read of them. Their owner can have changed it. */
  async #describeSamples(): Promise<void> {
    await this.database.current
      .insert(pharmacy)
      .values([...SAMPLE_PHARMACIES])
      .onConflictDoUpdate({
        target: pharmacy.number,
        set: {
          tradeNameCkb: sql`excluded.trade_name_ckb`,
          tradeNameAr: sql`excluded.trade_name_ar`,
          tradeNameEn: sql`excluded.trade_name_en`,
          addressCkb: sql`excluded.address_ckb`,
          addressAr: sql`excluded.address_ar`,
          addressEn: sql`excluded.address_en`,
          phone: sql`excluded.phone`,
        },
        // A pharmacy that an administrator has registered is not a sample, whatever its number.
        setWhere: sql`${pharmacy.licenceNo} IS NULL OR ${pharmacy.licenceNo} LIKE ${`${SAMPLE_LICENCE.prefix}%`}`,
      })
  }

  /** Changes only what differs. */
  async #openAlways(samples: readonly string[]): Promise<void> {
    if (samples.length === 0) return
    const db = this.database.current
    await db.delete(scheduleException).where(inArray(scheduleException.pharmacyId, [...samples]))
    const { opensAt, closesAt } = SAMPLE_HOURS
    const asBefore = and(
      eq(openingInterval.opensAt, opensAt),
      eq(openingInterval.closesAt, closesAt),
    )
    await db
      .delete(openingInterval)
      .where(and(inArray(openingInterval.pharmacyId, [...samples]), sql`NOT (${asBefore})`))
    await db
      .insert(openingInterval)
      .values(
        samples.flatMap((pharmacyId) =>
          [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ pharmacyId, weekday, ...SAMPLE_HOURS })),
        ),
      )
      .onConflictDoNothing()
  }

  async addPeople(): Promise<void> {
    const db = this.database.current
    const staff = db
      .select({ one: sql`1` })
      .from(staffMembership)
      .where(and(eq(staffMembership.pharmacyId, pharmacy.id), isNull(staffMembership.endedAt)))
    const alone = await db.select({ id: pharmacy.id }).from(pharmacy).where(notExists(staff))
    for (const { id: pharmacyId } of alone) {
      const accountId = await this.#add('staff', DEMO_NAMES.staff)
      await db.insert(staffMembership).values({ pharmacyId, accountId, role: 'OWNER' })
    }
    if (!(await this.#findAdministrator())) await this.#add('admin', DEMO_NAMES.admin)
  }

  async listPharmacies(): Promise<NamedPharmacy[]> {
    return this.database.current
      .select({ id: pharmacy.id, number: pharmacy.number, name: pharmacyName })
      .from(pharmacy)
      .orderBy(asc(pharmacy.number))
  }

  async findPerson(role: DemoRole): Promise<Actor | undefined> {
    const common = { memberships: [], sessionId: null, confirmedAt: new Date() }
    if (role.kind === 'patient') {
      await this.#addPatient(role.id)
      return { ...common, accountId: role.id, kind: 'patient', name: null }
    }
    if (role.kind === 'admin') {
      const found = await this.#findAdministrator()
      return found && { ...common, accountId: found.id, kind: 'admin', name: found.name }
    }
    const [owner] = await this.database.current
      .select({
        accountId: account.id,
        name: account.name,
        pharmacyId: pharmacy.id,
        pharmacyNumber: pharmacy.number,
        role: staffMembership.role,
      })
      .from(pharmacy)
      .innerJoin(staffMembership, eq(staffMembership.pharmacyId, pharmacy.id))
      .innerJoin(account, eq(account.id, staffMembership.accountId))
      .where(
        and(
          eq(pharmacy.number, role.number),
          eq(staffMembership.role, 'OWNER'),
          isNull(staffMembership.endedAt),
        ),
      )
    if (!owner) return undefined
    const { accountId, name, ...membership } = owner
    return { ...common, accountId, kind: 'staff', name, memberships: [membership] }
  }

  async #addPatient(id: string): Promise<void> {
    if (this.#patients.has(id)) return
    await this.database.transaction(async () => {
      const db = this.database.current
      await db.insert(account).values({ id, kind: 'patient', isDemo: true }).onConflictDoNothing()
      await db
        .insert(patientProfile)
        .values({ accountId: id, confirmedAdultAt: sql`now()` })
        .onConflictDoNothing()
    })
    this.#patients.add(id)
  }

  async #findAdministrator(): Promise<{ id: string; name: string | null } | undefined> {
    const [found] = await this.database.current
      .select({ id: account.id, name: account.name })
      .from(account)
      .where(eq(account.kind, 'admin'))
    return found
  }

  async #add(kind: 'staff' | 'admin', name: string): Promise<string> {
    const [row] = await this.database.current
      .insert(account)
      .values({ kind, name, isDemo: true })
      .returning({ id: account.id })
    if (!row) throw new Error('The invented person was not stored')
    return row.id
  }

  async deleteActivity(): Promise<void> {
    const db = this.database.current
    await db.execute(sql`TRUNCATE ${request}, ${reservation} CASCADE`)
    await db.update(pharmacy).set({ pausedAt: null, pausedUntil: null })
    await this.#describeSamples()
    const samples = await db
      .select({ id: pharmacy.id })
      .from(pharmacy)
      .where(like(pharmacy.licenceNo, `${SAMPLE_LICENCE.prefix}%`))
    await this.#openAlways(samples.map(({ id }) => id))
  }
}
