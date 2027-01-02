import { Database } from '@dawa/database'
import { delivery, target } from '@dawa/database/notification'
import { Injectable } from '@nestjs/common'
import { and, gt, isNotNull, isNull, lte, notInArray, or, sql } from 'drizzle-orm'

import { NOT_NEEDED } from '@/modules/notification/application/ports/alerts.js'

import type {
  AlertCounts,
  AlertOverviewReader,
} from '@/modules/notification/application/ports/alert-overview-reader.js'
import type { SQL } from 'drizzle-orm'

const { confirmedAt, sentAt, failedAt, failure, expiresAt, createdAt, kind } = delivery
const isSilentSoFar = isNull(confirmedAt)
const isOver = lte(expiresAt, sql`now()`)
/** Also if no one has even tried: that is how it looks when the jobs stand still. */
const wasNeeded = sql`${failure} IS DISTINCT FROM ${NOT_NEEDED}`

@Injectable()
export class DrizzleAlertOverview implements AlertOverviewReader {
  constructor(private readonly database: Database) {}

  async lastDay(serverKey: string | null): Promise<AlertCounts> {
    const db = this.database.current
    const [counts] = await db
      .select({
        // The device itself is the best witness, whatever the push service has said.
        arrived: count(isNotNull(confirmedAt)),
        failed: count(
          and(isSilentSoFar, isNull(sentAt), wasNeeded, or(isNotNull(failedAt), isOver)),
        ),
        silent: count(and(isSilentSoFar, isNotNull(sentAt), isOver)),
      })
      .from(delivery)
      .where(
        and(notInArray(kind, ['TEST', 'CHECK']), gt(createdAt, sql`now() - interval '24 hours'`)),
      )
    if (!counts) throw new Error('Counting gave no row')
    const isBroken = or(
      isNotNull(target.brokenAt),
      sql`${target.serverKey} IS DISTINCT FROM ${serverKey}`,
    )
    return { ...counts, brokenDevices: await db.$count(target, isBroken) }
  }
}

const count = (which: SQL | undefined) => sql<number>`count(*) FILTER (WHERE ${which})::int`
