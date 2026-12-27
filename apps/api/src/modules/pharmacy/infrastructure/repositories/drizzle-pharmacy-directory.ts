import { Database } from '@dawa/database'
import { pharmacy, pharmacyCard, pharmacyIsActive } from '@dawa/database/pharmacy'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'

import { isPaused } from '@/modules/pharmacy/domain/pause.js'

import { daysLeft } from './drizzle-licence.repository.js'

import type {
  KnownPharmacy,
  OpenCard,
  OwnPharmacy,
  PharmacyDirectory,
} from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import type { Pause } from '@/modules/pharmacy/domain/pause.js'
import type { Member } from '@/shared-kernel/actor.js'

const { id, number, pausedAt, pausedUntil } = pharmacy
/** The same moment for the whole transaction, and the same one that the triggers judge by. */
const isOpenNow = sql<boolean>`pharmacy.is_open(${id}, now())`
// A period that reaches the edge of what is looked at goes on, so nobody may read the edge as a time.
const openingsNow = sql<{ from: string | null; until: string | null }[]>`(
  SELECT coalesce(json_agg(json_build_object(
      'from', nullif(lower(period), now() - interval '1 day'),
      'until', nullif(upper(period), now() + interval '8 days')
    ) ORDER BY period), '[]')
  FROM unnest(pharmacy.open_times(
    ${id}, tstzrange(now() - interval '1 day', now() + interval '8 days'))) AS period
  WHERE upper(period) > now())`

@Injectable()
export class DrizzlePharmacyDirectory implements PharmacyDirectory {
  constructor(private readonly database: Database) {}

  // For choosing a pharmacy. It does not say who is paused.
  async list(): Promise<KnownPharmacy[]> {
    return this.database.current.select({ id, number }).from(pharmacy).orderBy(asc(number))
  }

  async listAskable(now: Date): Promise<KnownPharmacy[]> {
    const rows = await this.database.current
      .select({ id, number, pausedAt, pausedUntil })
      .from(pharmacy)
      .where(pharmacyIsActive)
      .orderBy(asc(number))
      .for('share')
    const free = rows.filter((row) => !isPaused(row, now)).map((row) => row.id)
    if (free.length === 0) return []
    // A statement of its own: after waiting for a lock, the first one still sees the old hours.
    return this.database.current
      .select({ id, number })
      .from(pharmacy)
      .where(and(inArray(id, free), isOpenNow))
      .orderBy(asc(number))
  }

  async isOpen(pharmacyId: string): Promise<boolean> {
    const found = await this.database.current
      .select({ id })
      .from(pharmacy)
      .where(and(eq(id, pharmacyId), isOpenNow))
    return found.length > 0
  }

  async cards(
    pharmacyIds: readonly string[],
  ): Promise<ReadonlyMap<string, OpenCard & { readonly isActive: boolean }>> {
    if (pharmacyIds.length === 0) return new Map()
    const rows = await this.database.current
      .select({ ...pharmacyCard, isActive: pharmacyIsActive, openings: openingsNow })
      .from(pharmacy)
      .where(inArray(id, [...new Set(pharmacyIds)]))
    return new Map(
      rows.map((row) => [
        row.id,
        {
          ...row,
          openings: row.openings.map(({ from, until }) => ({
            from: from === null ? null : new Date(from),
            until: until === null ? null : new Date(until),
          })),
        },
      ]),
    )
  }

  async lockActive(pharmacyId: string): Promise<boolean> {
    const found = await this.database.current
      .select({ id })
      .from(pharmacy)
      .where(and(eq(id, pharmacyId), pharmacyIsActive))
      .for('share')
    return found.length > 0
  }

  async find(pharmacyId: string): Promise<OwnPharmacy | undefined> {
    const [row] = await this.database.current
      .select({
        ...pharmacyCard,
        pausedAt,
        pausedUntil,
        standing: { state: pharmacy.state, reason: pharmacy.stateReason, daysLeft },
        licenceExpiresOn: pharmacy.licenceExpiresOn,
      })
      .from(pharmacy)
      .where(eq(id, pharmacyId))
    return row
  }

  async setPause({ pharmacyId, accountId }: Member, pause: Pause): Promise<boolean> {
    const changed = await this.database.current
      .update(pharmacy)
      .set({ ...pause, pausedBy: pause.pausedAt && accountId })
      .where(eq(id, pharmacyId))
      .returning({ id })
    return changed.length > 0
  }
}
