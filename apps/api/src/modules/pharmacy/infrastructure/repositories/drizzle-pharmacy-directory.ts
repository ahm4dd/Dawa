import { Database } from '@dawa/database'
import { pharmacy, pharmacyCard, pharmacyIsActive, pharmacyName } from '@dawa/database/pharmacy'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'

import { isPaused } from '@/modules/pharmacy/domain/policies/pause.js'

import type {
  KnownPharmacy,
  NamedPharmacy,
  OpenCard,
  OpenPharmacy,
  PharmacyDirectory,
} from '@/modules/pharmacy/application/ports/pharmacy-directory.js'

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

const FAR = sql`interval '3 days'`
// The edge of what is looked at is no time at which somebody opens.
const openNow = sql`(
  SELECT json_build_object(
    'since', nullif(lower(period), now() - ${FAR}), 'until', upper(period))
  FROM unnest(pharmacy.open_times(${id}, tstzrange(now() - ${FAR}, now() + ${FAR}))) AS period
  WHERE period @> now())`

@Injectable()
export class DrizzlePharmacyDirectory implements PharmacyDirectory {
  constructor(private readonly database: Database) {}

  // For choosing a pharmacy. It does not say who is paused.
  async list(): Promise<NamedPharmacy[]> {
    return this.database.current
      .select({ id, number, name: pharmacyName })
      .from(pharmacy)
      .orderBy(asc(number))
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

  async isAskable(pharmacyId: string, now: Date): Promise<boolean> {
    const [row] = await this.database.current
      .select({ pausedAt, pausedUntil })
      .from(pharmacy)
      .where(and(eq(id, pharmacyId), pharmacyIsActive, isOpenNow))
    return row !== undefined && !isPaused(row, now)
  }

  async isOpen(pharmacyId: string): Promise<boolean> {
    const found = await this.database.current
      .select({ id })
      .from(pharmacy)
      .where(and(eq(id, pharmacyId), isOpenNow))
    return found.length > 0
  }

  async listOpen(pharmacyId?: string): Promise<OpenPharmacy[]> {
    const rows = await this.database.current
      .select({
        id,
        number,
        now: sql<{ since: string | null; until: string } | null>`${openNow}`,
      })
      .from(pharmacy)
      .where(and(pharmacyIsActive, pharmacyId === undefined ? undefined : eq(id, pharmacyId)))
      .orderBy(asc(number))
    return rows.flatMap(({ now, ...known }) =>
      now
        ? [{ ...known, since: now.since ? new Date(now.since) : null, until: new Date(now.until) }]
        : [],
    )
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
}
