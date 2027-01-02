import { Database } from '@dawa/database'
import { delivery, target } from '@dawa/database/notification'
import { Injectable } from '@nestjs/common'
import { and, eq, inArray, max, sql } from 'drizzle-orm'

import type { AlertReachReader } from '@/modules/notification/application/ports/alert-reach-reader.js'
import type { SQL } from 'drizzle-orm'

/** What counts as a working device, for every page that says so. Never null. */
export const isWorking = (serverKey: string | null, hours: number): SQL<boolean> =>
  sql<boolean>`(${target.brokenAt} IS NULL
    AND ${target.serverKey} IS NOT DISTINCT FROM ${serverKey}
    AND coalesce(${target.lastConfirmedAt} > now() - make_interval(hours => ${hours}), false))`

@Injectable()
export class DrizzleAlertReach implements AlertReachReader {
  constructor(private readonly database: Database) {}

  async listOwners(
    accountIds: readonly string[],
    serverKey: string,
    hours: number,
  ): Promise<ReadonlyMap<string, boolean>> {
    if (accountIds.length === 0) return new Map()
    const rows = await this.database.current
      .select({
        accountId: target.accountId,
        works: sql<boolean>`bool_or(${isWorking(serverKey, hours)})`,
      })
      .from(target)
      .where(inArray(target.accountId, [...new Set(accountIds)]))
      .groupBy(target.accountId)
    return new Map(rows.map(({ accountId, works }) => [accountId, works]))
  }

  async listChecks(pharmacyIds: readonly string[]): Promise<ReadonlyMap<string, Date>> {
    if (pharmacyIds.length === 0) return new Map()
    const { pharmacyId, kind, createdAt } = delivery
    const rows = await this.database.current
      .select({ pharmacyId, writtenAt: max(createdAt) })
      .from(delivery)
      .where(and(eq(kind, 'CHECK'), inArray(pharmacyId, [...pharmacyIds])))
      .groupBy(pharmacyId)
    return new Map(
      rows.flatMap((row) =>
        row.pharmacyId && row.writtenAt ? [[row.pharmacyId, row.writtenAt] as const] : [],
      ),
    )
  }
}
