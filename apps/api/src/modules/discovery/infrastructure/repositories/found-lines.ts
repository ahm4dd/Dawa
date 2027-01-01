import { broadcast, request, requestLine, response } from '@dawa/database/discovery'
import { and, eq, exists, inArray, isNotNull, not, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'

import { current } from './request-sql.js'

import type {
  EarlierPart,
  OwnAnswer,
} from '@/modules/discovery/application/ports/request-reader.js'
import type { Database } from '@dawa/database'
import type { SQL } from 'drizzle-orm'

const GOOD_NEWS = ['AVAILABLE', 'PARTIAL', 'ALTERNATIVE', 'UNLISTED'] as const

const line = alias(requestLine, 'found_line')
const own = alias(response, 'own_answer')

/**
 * The lines that staff look for, of whatever pharmacy. It begins here and not with the requests of one
 * pharmacy: a rare name would have to look through all of them.
 */
export function foundLines(
  db: Database['current'],
  pharmacyId: string,
  { medicineIds, typed, publicRef }: NonNullable<EarlierPart['found']>,
) {
  const ids = sql`${`{${medicineIds.join(',')}}`}::uuid[]`
  const name = sql`concat_ws(' ', ${line.typedName}, ${line.typedStrength}, ${line.typedForm})`
  // Only letters, digits and spaces are left of a comparable text, so nothing in it is a pattern.
  // Without a word it is null, which fits nothing. An empty list would fit everything.
  const words = sql`nullif(ARRAY(
    SELECT '%' || word || '%'
    FROM unnest(string_to_array(catalogue.comparable(${typed}), ' ')) word), '{}')`
  const columns = { requestId: line.requestId, lineId: line.id }
  return db.$with('found').as(
    db
      .select(columns)
      .from(line)
      .where(sql`${line.productId} = ANY (${ids})`)
      .unionAll(
        db
          .select({ requestId: response.requestId, lineId: response.requestLineId })
          .from(response)
          .where(
            and(
              sql`${response.productId} = ANY (${ids})`,
              eq(response.pharmacyId, pharmacyId),
              current,
            ),
          ),
      )
      .unionAll(
        db
          .select(columns)
          .from(line)
          .where(
            and(isNotNull(line.typedName), sql`catalogue.comparable(${name}) LIKE ALL (${words})`),
          ),
      )
      .unionAll(
        db
          .select(columns)
          .from(line)
          .innerJoin(request, eq(request.id, line.requestId))
          .where(publicRef === null ? sql`false` : eq(request.publicRef, publicRef)),
      ),
  )
}

/** How this pharmacy has answered: about the lines that were found, or about any line. */
export function hasAnswered(
  db: Database['current'],
  pharmacyId: string,
  answer: OwnAnswer,
  found: ReturnType<typeof foundLines> | undefined,
): SQL | undefined {
  const isOwn = and(eq(own.pharmacyId, pharmacyId), sql`${own.supersededAt} IS NULL`)
  const isGood = inArray(own.status, GOOD_NEWS)
  if (found && answer !== 'none') {
    // Once for all of them. Asking for each request by itself took twice as long.
    const hadAny = sql`bool_or(${isGood})`
    const answered = db
      .select({ id: found.requestId })
      .from(found)
      .innerJoin(own, and(eq(own.requestLineId, found.lineId), isOwn))
      .groupBy(found.requestId)
      .having(answer === 'had' ? hadAny : not(hadAny))
    return inArray(broadcast.requestId, answered)
  }
  const hasOne = (which?: SQL): SQL =>
    exists(
      db
        .select({ id: own.id })
        .from(own)
        .where(and(eq(own.requestId, broadcast.requestId), isOwn, which)),
    )
  // One command answers for every medicine, so no answer for one means none at all.
  if (answer === 'none') return not(hasOne())
  return answer === 'had' ? hasOne(isGood) : and(hasOne(), not(hasOne(isGood)))
}
