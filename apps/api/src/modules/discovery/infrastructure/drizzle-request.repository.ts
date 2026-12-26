import { Database } from '@dawa/database'
import { broadcast, request, requestLine, response } from '@dawa/database/discovery'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray, isNull, lt, sql } from 'drizzle-orm'

import { DomainError } from '@/shared-kernel/domain-error.js'

import type {
  AskedLine,
  BoardRow,
  EndedRequest,
  NewRequest,
  Offer,
  PatientRow,
  RequestRepository,
} from '@/modules/discovery/application/request.repository.js'
import type { AnswerStatus, RequestState } from '@/modules/discovery/domain/request.js'
import type { Member } from '@/shared-kernel/actor.js'
import type { SQL } from 'drizzle-orm'

const current = isNull(response.supersededAt)
/** The state at this moment, also if the clock has not come round yet. */
const stateNow = sql<RequestState>`discovery.state_now("request")`
const inTime = sql<boolean>`${broadcast.answerUntil} > now()`
const WITH_TIME = ['OPEN', 'SATISFIED'] as const
const NOT_OVER = [...WITH_TIME, 'HOLDING'] as const

@Injectable()
export class DrizzleRequestRepository implements RequestRepository {
  constructor(private readonly database: Database) {}

  async open(input: NewRequest): Promise<string> {
    const db = this.database.current
    const [row] = await db
      .insert(request)
      .values({ patientId: input.patientId, paramVersion: input.paramVersion })
      .returning({ id: request.id })
    if (!row) throw new Error('The request was not stored')
    const requestId = row.id
    await db
      .insert(requestLine)
      .values({ requestId, productId: input.medicineId, quantity: input.packs })
    await db.insert(broadcast).values(
      input.pharmacyIds.map((pharmacyId) => ({
        requestId,
        pharmacyId,
        answerUntil: input.expiresAt,
      })),
    )
    await db
      .update(request)
      .set({ state: 'OPEN', submittedAt: input.submittedAt, expiresAt: input.expiresAt })
      .where(eq(request.id, requestId))
    return requestId
  }

  async listForPatient(patientId: string): Promise<PatientRow[]> {
    const db = this.database.current
    const rows = await db
      .select({
        id: request.id,
        paramVersion: request.paramVersion,
        medicineId: requestLine.productId,
        packs: requestLine.quantity,
        askedAt: request.createdAt,
        // Every request in the list was sent, so it has a time.
        expiresAt: sql<Date>`${request.expiresAt}`.mapWith(request.expiresAt),
        closed: request.closedByPatient,
        ended: sql<boolean>`${stateNow} IN ('CLOSED', 'EXPIRED') AND NOT ${request.closedByPatient}`,
      })
      .from(request)
      .innerJoin(requestLine, eq(requestLine.requestId, request.id))
      .where(eq(request.patientId, patientId))
      .orderBy(desc(request.createdAt))
      .limit(20)
    const ids = rows.map(({ id }) => id)
    if (ids.length === 0) return []

    const [sent, answers] = await Promise.all([
      db
        .select({
          requestId: broadcast.requestId,
          pharmacyId: broadcast.pharmacyId,
          answerUntil: broadcast.answerUntil,
        })
        .from(broadcast)
        .where(inArray(broadcast.requestId, ids)),
      db
        .select({
          requestId: response.requestId,
          pharmacyId: response.pharmacyId,
          status: response.status,
          answeredAt: response.createdAt,
          withdrawnAt: response.supersededAt,
        })
        .from(response)
        .where(inArray(response.requestId, ids))
        .orderBy(asc(response.createdAt)),
    ])
    return rows.map((row) => {
      const own = sent.filter(({ requestId }) => requestId === row.id)
      const last = Math.max(...own.map(({ answerUntil }) => answerUntil.getTime()))
      return {
        ...row,
        askedPharmacies: own.map(({ pharmacyId }) => pharmacyId),
        answersUntil: own.length > 0 ? new Date(last) : row.expiresAt,
        answers: answers.filter(({ requestId }) => requestId === row.id),
      }
    })
  }

  // Never select the patient, the request ID or the request state here (INV-03, FR-REQ-043).
  // It says "closed" when the time to answer is over or the patient has closed it, which is only
  // possible while nothing is reserved. So it gives nothing away.
  async listForPharmacy(pharmacyId: string): Promise<BoardRow[]> {
    return this.database.current
      .select({
        id: broadcast.id,
        medicineId: requestLine.productId,
        packs: requestLine.quantity,
        askedAt: broadcast.createdAt,
        answer: response.status,
        answerUntil: broadcast.answerUntil,
        closed: sql<boolean>`NOT ${inTime} OR ${request.closedByPatient}`,
      })
      .from(broadcast)
      .innerJoin(request, eq(request.id, broadcast.requestId))
      .innerJoin(requestLine, eq(requestLine.requestId, broadcast.requestId))
      .leftJoin(
        response,
        and(
          eq(response.requestLineId, requestLine.id),
          eq(response.pharmacyId, broadcast.pharmacyId),
          current,
        ),
      )
      .where(eq(broadcast.pharmacyId, pharmacyId))
      .orderBy(desc(broadcast.createdAt))
      .limit(50)
  }

  async findAsked(broadcastId: string, pharmacyId: string): Promise<AskedLine | undefined> {
    const [row] = await this.#asked(eq(broadcast.id, broadcastId), pharmacyId).for('share')
    return row
  }

  async lockAsked(
    asked: { broadcastId: string } | { requestId: string },
    pharmacyId: string,
  ): Promise<AskedLine | undefined> {
    const which =
      'broadcastId' in asked
        ? eq(broadcast.id, asked.broadcastId)
        : eq(broadcast.requestId, asked.requestId)
    const [row] = await this.#asked(which, pharmacyId)
    // Locks the request alone: also locking the joined rows would break the lock order. Only
    // the state can have changed since the first query.
    const state = row && (await this.lockState(row.requestId))
    return state && { ...row, state }
  }

  #asked(which: SQL, pharmacyId: string) {
    return this.database.current
      .select({
        requestId: request.id,
        patientId: request.patientId,
        state: stateNow,
        inTime,
        lineId: requestLine.id,
        packs: requestLine.quantity,
      })
      .from(broadcast)
      .innerJoin(request, eq(request.id, broadcast.requestId))
      .innerJoin(requestLine, eq(requestLine.requestId, request.id))
      .where(and(which, eq(broadcast.pharmacyId, pharmacyId)))
  }

  async addAnswer(
    line: AskedLine,
    { pharmacyId, accountId }: Member,
    status: AnswerStatus,
  ): Promise<boolean> {
    const added = await this.database.current
      .insert(response)
      .values({
        requestId: line.requestId,
        requestLineId: line.lineId,
        pharmacyId,
        status,
        quantity: status === 'AVAILABLE' ? line.packs : null,
        answeredBy: accountId,
      })
      .onConflictDoNothing()
      .returning({ id: response.id })
    return added.length > 0
  }

  async currentAnswer(line: AskedLine, pharmacyId: string): Promise<AnswerStatus | undefined> {
    const [row] = await this.database.current
      .select({ status: response.status })
      .from(response)
      .where(
        and(eq(response.requestLineId, line.lineId), eq(response.pharmacyId, pharmacyId), current),
      )
    return row?.status
  }

  async replaceAnswer(line: AskedLine, member: Member, status: AnswerStatus): Promise<void> {
    await this.database.current
      .update(response)
      .set({ supersededAt: sql`now()` })
      .where(
        and(
          eq(response.requestLineId, line.lineId),
          eq(response.pharmacyId, member.pharmacyId),
          current,
        ),
      )
    if (!(await this.addAnswer(line, member, status))) {
      throw new Error('The answer was not replaced')
    }
  }

  async lockState(requestId: string, patientId?: string): Promise<RequestState | undefined> {
    const [row] = await this.database.current
      .select({
        state: request.state,
        isOver: sql<boolean>`${request.expiresAt} <= now()`,
      })
      .from(request)
      .where(
        and(
          eq(request.id, requestId),
          patientId === undefined ? undefined : eq(request.patientId, patientId),
        ),
      )
      .for('update')
    if (row?.isOver && WITH_TIME.some((state) => state === row.state)) {
      const [ended] = await this.#end([requestId])
      return ended?.state
    }
    return row?.state
  }

  /** A statement of its own after the lock, so that it sees every reservation made before it. */
  async #end(ids: string[]) {
    return this.database.current
      .update(request)
      .set({ state: stateNow })
      .where(inArray(request.id, ids))
      .returning({ id: request.id, patientId: request.patientId, state: request.state })
  }

  async patientsAskingAt(pharmacyId: string): Promise<string[]> {
    const rows = await this.database.current
      .selectDistinct({ patientId: request.patientId })
      .from(request)
      .innerJoin(broadcast, eq(broadcast.requestId, request.id))
      .where(and(eq(broadcast.pharmacyId, pharmacyId), inArray(request.state, NOT_OVER)))
    return rows.map(({ patientId }) => patientId)
  }

  async endOverdue(): Promise<EndedRequest[]> {
    const db = this.database.current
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
    const ended = await this.#end(ids)
    const sent = await db
      .select({ requestId: broadcast.requestId, pharmacyId: broadcast.pharmacyId })
      .from(broadcast)
      .where(inArray(broadcast.requestId, ids))
    return ended.map(({ id, patientId }) => ({
      patientId,
      pharmacyIds: sent.flatMap((each) => (each.requestId === id ? [each.pharmacyId] : [])),
    }))
  }

  async offersOf(requestId: string, pharmacyId: string): Promise<Offer[]> {
    const rows = await this.database.current
      .select({
        requestLineId: response.requestLineId,
        responseId: response.id,
        productId: requestLine.productId,
        quantity: requestLine.quantity,
      })
      .from(response)
      .innerJoin(requestLine, eq(requestLine.id, response.requestLineId))
      .where(
        and(
          eq(response.requestId, requestId),
          eq(response.pharmacyId, pharmacyId),
          eq(response.status, 'AVAILABLE'),
          current,
        ),
      )
    return rows
  }

  async markSatisfied(requestId: string): Promise<void> {
    if (!(await this.#move(requestId, 'OPEN', 'SATISFIED'))) {
      throw new DomainError('already-reserved', 'This request already has a reservation')
    }
  }

  async release(requestId: string): Promise<void> {
    if (await this.#move(requestId, 'SATISFIED', 'OPEN')) return
    if (!(await this.#move(requestId, 'HOLDING', 'CLOSED'))) {
      throw new Error('A request with a reservation was neither SATISFIED nor HOLDING')
    }
  }

  async reopen(requestId: string, until: Date, most: number): Promise<boolean> {
    const changed = await this.database.current
      .update(request)
      .set({
        state: 'OPEN',
        expiresAt: sql`greatest(${request.expiresAt}, ${until.toISOString()}::timestamptz)`,
        reopened: sql`${request.reopened} + 1`,
      })
      .where(
        and(
          eq(request.id, requestId),
          inArray(request.state, ['SATISFIED', 'HOLDING']),
          lt(request.reopened, most),
        ),
      )
      .returning({ id: request.id })
    return changed.length > 0
  }

  async paramVersionOf(requestId: string): Promise<number> {
    const [row] = await this.database.current
      .select({ paramVersion: request.paramVersion })
      .from(request)
      .where(eq(request.id, requestId))
    if (!row) throw new Error('There is no such request')
    return row.paramVersion
  }

  async finish(requestId: string): Promise<void> {
    await this.#move(requestId, 'HOLDING', 'CLOSED')
  }

  async markClosed(requestId: string): Promise<void> {
    if (!(await this.#move(requestId, 'OPEN', 'CLOSED', { closedByPatient: true }))) {
      throw new DomainError('wrong-state', 'The request is not open')
    }
  }

  async #move(
    requestId: string,
    from: RequestState,
    to: RequestState,
    more: { closedByPatient?: true } = {},
  ): Promise<boolean> {
    const changed = await this.database.current
      .update(request)
      .set({ state: to, ...more })
      .where(and(eq(request.id, requestId), eq(request.state, from)))
      .returning({ id: request.id })
    return changed.length > 0
  }

  async askedPharmacies(requestId: string): Promise<string[]> {
    const rows = await this.database.current
      .select({ id: broadcast.pharmacyId })
      .from(broadcast)
      .where(eq(broadcast.requestId, requestId))
    return rows.map(({ id }) => id)
  }
}
