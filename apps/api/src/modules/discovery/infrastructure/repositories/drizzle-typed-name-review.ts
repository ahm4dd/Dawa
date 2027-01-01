import { Database } from '@dawa/database'
import { requestLine } from '@dawa/database/discovery'
import { Injectable } from '@nestjs/common'
import { inArray, sql } from 'drizzle-orm'

import type {
  SeenTypedName,
  TypedNameGroup,
  TypedNameReview,
} from '@/modules/discovery/application/ports/typed-name-review.js'
import type { SQL } from 'drizzle-orm'

/** More than this on one page would not help anybody. */
const MOST = 200

const typed = sql`concat_ws(' ', l.typed_name, l.typed_strength, l.typed_form)`
const key = sql`catalogue.comparable(${typed})`

/** Nothing selects the request, the patient or the pharmacy, so nothing can leave by accident. */
const waiting = (only: SQL): SQL => sql`
  SELECT key, name, strength, form, times::int, reported AS "isReported"
  FROM (
    SELECT ${key} AS key,
      (array_agg(l.typed_name ORDER BY r.created_at DESC, l.id))[1] AS name,
      (array_agg(l.typed_strength ORDER BY r.created_at DESC, l.id))[1] AS strength,
      (array_agg(l.typed_form ORDER BY r.created_at DESC, l.id))[1] AS form,
      count(*) AS times,
      max(l.typed_checked_at) AS checked_at,
      coalesce(max(a.reported_at) > coalesce(max(l.typed_checked_at), '-infinity'), false) AS reported
    FROM discovery.request_line l
    JOIN discovery.request r ON r.id = l.request_id AND r.state <> 'DRAFT'
    LEFT JOIN LATERAL (
      SELECT max(a.created_at) AS reported_at FROM discovery.response a
      WHERE a.request_line_id = l.id AND a.status = 'NOT_ASKABLE' AND a.superseded_at IS NULL
    ) a ON true
    WHERE l.typed_name IS NOT NULL AND ${only}
    GROUP BY 1
  ) g
  WHERE (checked_at IS NULL OR reported)
    AND NOT catalogue.names_controlled(concat_ws(' ', name, strength, form))
  ORDER BY reported DESC, times DESC, key
  LIMIT ${MOST}`

@Injectable()
export class DrizzleTypedNameReview implements TypedNameReview {
  constructor(private readonly database: Database) {}

  async waiting(): Promise<TypedNameGroup[]> {
    return this.#rows<TypedNameGroup>(waiting(sql`true`))
  }

  async markChecked(
    { key: wanted, isReported }: SeenTypedName,
    by: string,
    at: Date,
  ): Promise<boolean> {
    const locked = (await this.database.inTransaction.execute(sql`
      SELECT l.id FROM discovery.request_line l
      JOIN discovery.request r ON r.id = l.request_id AND r.state <> 'DRAFT'
      WHERE l.typed_name IS NOT NULL AND ${key} = ${wanted}
      ORDER BY l.id FOR UPDATE OF l`)) as unknown as { rows: { id: string }[] }
    // Only now: somebody else may have looked at it while this waited.
    const [now] = await this.#rows<TypedNameGroup>(waiting(sql`${key} = ${wanted}`))
    if (!now || (now.isReported && !isReported)) return false
    await this.database.inTransaction
      .update(requestLine)
      .set({ typedCheckedAt: at, typedCheckedBy: by })
      .where(
        inArray(
          requestLine.id,
          locked.rows.map(({ id }) => id),
        ),
      )
    return true
  }

  async #rows<Row>(query: SQL): Promise<Row[]> {
    const { rows } = (await this.database.current.execute(query)) as unknown as { rows: Row[] }
    return rows
  }
}
