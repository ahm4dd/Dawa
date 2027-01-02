import { Database } from '@dawa/database'
import { broadcast, request, requestLine } from '@dawa/database/discovery'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, inArray, isNotNull, or, sql } from 'drizzle-orm'

import { Request } from '@/modules/discovery/domain/aggregates/request.js'

import { stateNow, WITH_TIME } from './request-sql.js'

import type {
  EndedRequest,
  NewRequest,
  RequestRepository,
} from '@/modules/discovery/application/ports/request.repository.js'
import type { WantedMedicine } from '@/modules/discovery/domain/aggregates/request.js'
import type { History } from '@dawa/abuse-policy'

/** See `Facts`. A draft has no time yet, so it is not over. */
const facts = {
  isOver: sql<boolean>`coalesce(${request.expiresAt} <= now(), false)`,
  at: sql<Date>`clock_timestamp()`.mapWith(request.createdAt),
  hasFreeMedicine: sql<boolean>`discovery.has_free_line(${request.id})`,
  hasActiveReservation: sql<boolean>`discovery.has_active_reservation(${request.id})`,
  wasReserved: sql<boolean>`discovery.was_reserved(${request.id})`,
}

/**
 * One text for each medicine. A typed name that was deleted is like no other. With names of its own:
 * in a query of one table, Drizzle writes columns without their table.
 */
const MEDICINES = sql<string[]>`array(
  SELECT coalesce(l.product_id::text,
    CASE WHEN l.typed_name IS NOT NULL THEN catalogue.comparable(
      concat_ws(' ', l.typed_name, l.typed_strength, l.typed_form)) END,
    l.id::text)
  FROM discovery.request_line l WHERE l.request_id = "request"."id")`

@Injectable()
export class DrizzleRequestRepository implements RequestRepository {
  constructor(private readonly database: Database) {}

  async lockPatient(patientId: string): Promise<void> {
    await this.database.inTransaction.execute(sql`SELECT kernel.lock_patient(${patientId}::uuid)`)
  }

  async historyOf(patientId: string): Promise<History> {
    const db = this.database.inTransaction
    const requests = await db
      .select({
        id: request.id,
        submittedAt: request.submittedAt,
        // The same as the trigger `request_few_open`.
        isOpen: sql<boolean>`${request.reopened} = 0 AND ${inArray(request.state, WITH_TIME)}
          AND ${request.expiresAt} > now()`,
        medicines: MEDICINES,
      })
      .from(request)
      .where(
        and(
          eq(request.patientId, patientId),
          or(
            sql`${request.submittedAt} > now() - interval '7 days'`,
            inArray(request.state, WITH_TIME),
          ),
        ),
      )
    const notCollected = await db
      .select({
        at: sql<Date>`n.at`.mapWith(request.createdAt),
        pauseDays: sql<number>`n.pause_days`,
      })
      .from(sql`reservation.not_collected(${patientId}::uuid) n`)
    return {
      requests: requests.flatMap(({ submittedAt, ...each }) =>
        submittedAt ? [{ ...each, submittedAt }] : [],
      ),
      notCollected,
    }
  }

  async keysOf(wanted: readonly WantedMedicine[]): Promise<string[]> {
    const keys: string[] = []
    // One after the other: they share the one connection of the transaction.
    for (const each of wanted) {
      if ('medicineId' in each) {
        keys.push(each.medicineId)
        continue
      }
      const { name, strength, form } = each.typed
      const [row] = await this.database.inTransaction.select({ key: sql<string>`typed.key` }).from(
        sql`catalogue.comparable(
            concat_ws(' ', ${name}::text, ${strength}::text, ${form}::text)) AS typed(key)`,
      )
      keys.push(row?.key ?? name)
    }
    return keys
  }

  async open({ wanted, pharmacyIds, ...input }: NewRequest): Promise<string | undefined> {
    const db = this.database.inTransaction
    const [row] = await db
      .insert(request)
      .values({
        patientId: input.patientId,
        publicRef: input.publicRef,
        paramVersion: input.paramVersion,
      })
      .onConflictDoNothing()
      .returning({ id: request.id })
    if (!row) return undefined
    const requestId = row.id
    await db.insert(requestLine).values(
      wanted.map((each, index) => ({
        requestId,
        position: index + 1,
        quantity: each.packs,
        ...('medicineId' in each
          ? { productId: each.medicineId }
          : {
              typedName: each.typed.name,
              typedStrength: each.typed.strength,
              typedForm: each.typed.form,
            }),
      })),
    )
    await db
      .insert(broadcast)
      .values(
        pharmacyIds.map((pharmacyId) => ({ requestId, pharmacyId, answerUntil: input.expiresAt })),
      )
    await db
      .update(request)
      .set({ state: 'OPEN', submittedAt: input.submittedAt, expiresAt: input.expiresAt })
      .where(eq(request.id, requestId))
    return requestId
  }

  async load(requestId: string, patientId?: string): Promise<Request | undefined> {
    const db = this.database.inTransaction
    const [stored] = await db
      .select({
        id: request.id,
        patientId: request.patientId,
        state: request.state,
        closedByPatient: request.closedByPatient,
        expiresAt: request.expiresAt,
        reopened: request.reopened,
        paramVersion: request.paramVersion,
      })
      .from(request)
      .where(
        and(
          eq(request.id, requestId),
          patientId === undefined ? undefined : eq(request.patientId, patientId),
        ),
      )
      .for('update')
    if (!stored) return undefined
    // A statement of its own after the lock, so that it sees every reservation made before it.
    const [known] = await db.select(facts).from(request).where(eq(request.id, requestId))
    if (!known) throw new Error('A locked request is gone')
    const loaded = new Request(stored, known)
    loaded.endIfOver()
    // On its own, so that the audit record has both steps if the command changes it once more.
    await this.save(loaded)
    return loaded
  }

  async save(changed: Request): Promise<void> {
    const { changes } = changed
    if (!changes) return
    const { from, to } = changes
    const saved = await this.database.inTransaction
      .update(request)
      .set(to)
      .where(
        and(
          eq(request.id, changed.id),
          eq(request.state, from.state),
          eq(request.reopened, from.reopened),
        ),
      )
      .returning({ id: request.id })
    if (saved.length === 0) throw new Error('This request was changed without its lock')
    changed.markStored()
  }

  async endOverdue(): Promise<EndedRequest[]> {
    const db = this.database.inTransaction
    // Whoever is working on a request at the moment ends it as well.
    const due = await db
      .select({ id: request.id })
      .from(request)
      .where(and(inArray(request.state, WITH_TIME), sql`${request.expiresAt} <= now()`))
      .orderBy(asc(request.expiresAt))
      .limit(200)
      .for('update', { skipLocked: true })
    if (due.length === 0) return []
    const ids = due.map(({ id }) => id)
    // A statement of its own after the lock, so that it sees every reservation made before it.
    const ended = await db
      .update(request)
      .set({ state: stateNow })
      .where(inArray(request.id, ids))
      .returning({ id: request.id, patientId: request.patientId })
    const sent = await db
      .select({ requestId: broadcast.requestId, pharmacyId: broadcast.pharmacyId })
      .from(broadcast)
      .where(inArray(broadcast.requestId, ids))
    return ended.map(({ id, patientId }) => ({
      patientId,
      pharmacyIds: sent.flatMap((each) => (each.requestId === id ? [each.pharmacyId] : [])),
    }))
  }

  async forgetTypedNames(days: number): Promise<void> {
    const db = this.database.inTransaction
    const old = db
      .select({ id: request.id })
      .from(request)
      .where(
        // By age and not by state: a medicine that nobody collected keeps its request alive.
        sql`${request.createdAt} < now() - make_interval(days => ${days})`,
      )
    await db
      .update(requestLine)
      .set({
        typedName: null,
        typedStrength: null,
        typedForm: null,
        typedDeletedAt: sql`now()`,
      })
      .where(and(isNotNull(requestLine.typedName), inArray(requestLine.requestId, old)))
  }
}
