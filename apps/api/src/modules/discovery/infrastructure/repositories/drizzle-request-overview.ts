import { Database } from '@dawa/database'
import { broadcast, request, response } from '@dawa/database/discovery'
import { Injectable } from '@nestjs/common'
import { and, eq, gt, inArray, notExists, sql } from 'drizzle-orm'

import type {
  RequestOverviewReader,
  RequestOverviewView,
} from '@/modules/discovery/application/ports/request-overview-reader.js'

@Injectable()
export class DrizzleRequestOverview implements RequestOverviewReader {
  constructor(private readonly database: Database) {}

  async now(): Promise<RequestOverviewView> {
    const db = this.database.current
    // The time as well: the clock may not have come round yet.
    const isOpen = and(
      inArray(request.state, ['OPEN', 'SATISFIED']),
      gt(request.expiresAt, sql`now()`),
    )
    const answers = db
      .select({ one: sql`1` })
      .from(response)
      .where(eq(response.requestId, request.id))
    // In one statement, so that never more are without an answer than are open.
    const [requests] = await db
      .select({
        open: sql<number>`count(*)::int`,
        unanswered: sql<number>`count(*) FILTER (WHERE ${notExists(answers)})::int`,
      })
      .from(request)
      .where(isOpen)
    if (!requests) throw new Error('Counting gave no row')
    const lastHour = gt(broadcast.createdAt, sql`now() - interval '1 hour'`)
    return { ...requests, askedLastHour: await db.$count(broadcast, lastHour) }
  }
}
