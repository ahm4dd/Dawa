import { requestLine } from '@dawa/database/discovery'
import { asc, inArray } from 'drizzle-orm'

import type { LineRow } from '@/modules/discovery/application/ports/request-reader.js'
import type { Database } from '@dawa/database'

/** The medicines of each of these requests, in the order of the patient. */
export async function linesOf(
  database: Database,
  requestIds: readonly string[],
): Promise<ReadonlyMap<string, LineRow[]>> {
  const rows = await database.current
    .select({
      requestId: requestLine.requestId,
      id: requestLine.id,
      medicineId: requestLine.productId,
      packs: requestLine.quantity,
      name: requestLine.typedName,
      strength: requestLine.typedStrength,
      form: requestLine.typedForm,
    })
    .from(requestLine)
    .where(inArray(requestLine.requestId, [...requestIds]))
    .orderBy(asc(requestLine.position))
  // Without the ID of the request: a pharmacy sees these lines too (INV-03).
  const lines = new Map<string, LineRow[]>()
  for (const { requestId, name, strength, form, ...rest } of rows) {
    const line = { ...rest, typed: name === null ? null : { name, strength, form } }
    lines.set(requestId, [...(lines.get(requestId) ?? []), line])
  }
  return lines
}
