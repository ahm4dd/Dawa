import { Database } from '@dawa/database'
import { delivery, target } from '@dawa/database/notification'
import { Injectable } from '@nestjs/common'
import { and, gt, isNotNull, isNull, lte, ne, or, sql } from 'drizzle-orm'

import type {
  AlertCounts,
  AlertOverviewReader,
} from '@/modules/notification/application/ports/alert-overview-reader.js'
import type { SQL } from 'drizzle-orm'

const { confirmedAt, sentAt, failedAt, expiresAt, createdAt, kind } = delivery
const isSilentSoFar = isNull(confirmedAt)

@Injectable()
export class DrizzleAlertOverview implements AlertOverviewReader {
  constructor(private readonly database: Database) {}

  async lastDay(serverKey: string | null): Promise<AlertCounts> {
    const db = this.database.current
    const [counts] = await db
      .select({
        // The device itself is the best witness, whatever the push service has said.
        arrived: count(isNotNull(confirmedAt)),
        failed: count(and(isSilentSoFar, isNull(sentAt), isNotNull(failedAt))),
        silent: count(and(isSilentSoFar, isNotNull(sentAt), lte(expiresAt, sql`now()`))),
      })
      .from(delivery)
      .where(and(ne(kind, 'TEST'), gt(createdAt, sql`now() - interval '24 hours'`)))
    if (!counts) throw new Error('Counting gave no row')
    const isBroken = or(
      isNotNull(target.brokenAt),
      sql`${target.serverKey} IS DISTINCT FROM ${serverKey}`,
    )
    return { ...counts, brokenDevices: await db.$count(target, isBroken) }
  }
}

const count = (which: SQL | undefined) => sql<number>`count(*) FILTER (WHERE ${which})::int`
