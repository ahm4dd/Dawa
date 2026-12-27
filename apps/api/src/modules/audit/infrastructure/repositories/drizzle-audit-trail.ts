import { Database } from '@dawa/database'
import { auditRecord as record } from '@dawa/database/audit'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, gt, gte, inArray, lt, or, sql } from 'drizzle-orm'

import type {
  AuditEntry,
  AuditSearch,
  AuditTrail,
} from '@/modules/audit/application/ports/audit-trail.js'

const PART = 1000

@Injectable()
export class DrizzleAuditTrail implements AuditTrail {
  constructor(private readonly database: Database) {}

  async *search(search: AuditSearch): AsyncGenerator<AuditEntry[]> {
    const { from, until, person, entityType, entityId, action } = search
    const names = person === undefined ? [] : await this.#namesOf(person)
    let last = 0
    for (;;) {
      const entries = await this.database.current
        .select()
        .from(record)
        .where(
          and(
            gt(record.seq, last),
            from && gte(record.recordedAt, from),
            until && lt(record.recordedAt, until),
            person === undefined
              ? undefined
              : or(inArray(record.actorId, names), inArray(record.entityId, names)),
            entityType === undefined ? undefined : eq(record.entityType, entityType),
            entityId === undefined ? undefined : eq(record.entityId, entityId),
            action === undefined ? undefined : eq(record.action, action),
          ),
        )
        .orderBy(asc(record.seq))
        .limit(PART)
      if (entries.length > 0) yield entries
      if (entries.length < PART) return
      last = entries.at(-1)?.seq ?? last
    }
  }

  /** The ID, and for a patient also the codes of every day that still has its key (FR-AUD-007). */
  async #namesOf(person: string): Promise<string[]> {
    const { rows } = (await this.database.current.execute(sql`
      SELECT audit.patient_code(a.id, purpose, k.day) AS name
      FROM identity.account a, audit.patient_key k, unnest(ARRAY['account', 'activity']) AS purpose
      WHERE a.id = ${person}::uuid AND a.kind = 'patient'`)) as unknown as {
      rows: { name: string }[]
    }
    return [person, ...rows.map(({ name }) => name)]
  }
}
