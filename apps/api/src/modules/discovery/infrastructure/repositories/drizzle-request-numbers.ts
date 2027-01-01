import { Database } from '@dawa/database'
import { broadcast, request, response } from '@dawa/database/discovery'
import { Injectable } from '@nestjs/common'
import { and, eq, inArray, sql } from 'drizzle-orm'

import { RequestNumbersReader } from '@/modules/discovery/application/ports/request-numbers-reader.js'

import { current, isClosed } from './request-sql.js'

import type { RequestPeriods } from '@/modules/discovery/application/ports/request-numbers-reader.js'
import type { SQL } from 'drizzle-orm'

/** BR-01. */
const positive = inArray(response.status, ['AVAILABLE', 'PARTIAL', 'ALTERNATIVE'])

@Injectable()
export class DrizzleRequestNumbers implements RequestNumbersReader {
  constructor(private readonly database: Database) {}

  async of(pharmacyId: string): Promise<RequestPeriods> {
    const db = this.database.current
    const given = db
      .select({
        // Of any kind, and also if it was replaced later (BR-05).
        firstAt: sql`min(${response.createdAt})`.as('first_at'),
        answers: sql`count(*) FILTER (WHERE ${current})`.as('answers'),
        positive: sql`count(*) FILTER (WHERE ${and(current, positive)})`.as('positive'),
      })
      .from(response)
      .where(
        and(
          eq(response.requestId, broadcast.requestId),
          eq(response.pharmacyId, broadcast.pharmacyId),
        ),
      )
      .as('given')
    const isAnswered = sql`${given.firstAt} IS NOT NULL`
    const numbers = (since: SQL) => ({
      received: count(since),
      answered: count(since, isAnswered),
      // The same rule as in the list of requests. The state would say more (FR-REQ-043).
      waiting: count(since, sql`NOT ${isAnswered}`, sql`NOT ${isClosed}`),
      secondsToAnswer: sql<number | null>`(percentile_cont(0.5) WITHIN GROUP (
        ORDER BY extract(epoch FROM ${given.firstAt} - ${broadcast.createdAt})
      ) FILTER (WHERE ${and(since, isAnswered)}))::int`,
      answers: sql<number>`coalesce(sum(${given.answers}) FILTER (WHERE ${since}), 0)::int`,
      positive: sql<number>`coalesce(sum(${given.positive}) FILTER (WHERE ${since}), 0)::int`,
    })
    const [row] = await db
      .select({ week: numbers(lastDays(7)), month: numbers(lastDays(30)) })
      .from(broadcast)
      .innerJoin(request, eq(request.id, broadcast.requestId))
      .innerJoinLateral(given, sql`true`)
      .where(and(eq(broadcast.pharmacyId, pharmacyId), lastDays(30)))
    if (!row) throw new Error('Counting gave no row')
    return row
  }
}

const count = (...which: SQL[]) => sql<number>`count(*) FILTER (WHERE ${and(...which)})::int`

const lastDays = (days: number): SQL =>
  sql`${broadcast.createdAt} >= now() - make_interval(hours => ${days * 24})`
