import { Database } from '@dawa/database'
import { broadcast, request, requestLine, response } from '@dawa/database/discovery'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm'

import type {
  AskedRequest,
  BoardRow,
  EndedRequest,
  GivenAnswer,
  LineRow,
  NewRequest,
  Offer,
  PatientRow,
  RequestRepository,
} from '@/modules/discovery/application/ports/request.repository.js'
import type { AnswerStatus, RequestState } from '@/modules/discovery/domain/request.js'
import type { Member } from '@/shared-kernel/actor.js'
import type { SQL } from 'drizzle-orm'

const current = isNull(response.supersededAt)
/** The state at this moment, also if the clock has not come round yet. */
const stateNow = sql<RequestState>`discovery.state_now("request")`
/** After a change of its reservations. Only for a request that is locked. */
const settledState = sql<RequestState>`discovery.settled_state("request")`
const inTime = sql<boolean>`${broadcast.answerUntil} > now()`
const WITH_TIME = ['OPEN', 'SATISFIED'] as const
const NOT_OVER = [...WITH_TIME, 'HOLDING'] as const
/** As many as the patient's app shows. */
const RECENT = 20
/** As many as the counter of a pharmacy shows. */
const ON_THE_BOARD = 50

const byId = (one: string, two: string): number => (one < two ? -1 : 1)

@Injectable()
export class DrizzleRequestRepository implements RequestRepository {
  constructor(private readonly database: Database) {}

  async open({ wanted, pharmacyIds, ...input }: NewRequest): Promise<string | undefined> {
    const db = this.database.current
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
      wanted.map(({ medicineId, packs }, index) => ({
        requestId,
        position: index + 1,
        productId: medicineId,
        quantity: packs,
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

  async recentOf(patientId: string): Promise<string[]> {
    const rows = await this.database.current
      .select({ id: request.id })
      .from(request)
      .where(eq(request.patientId, patientId))
      .orderBy(desc(request.createdAt))
      .limit(RECENT)
    return rows.map(({ id }) => id)
  }

  async listForPatient(patientId: string): Promise<PatientRow[]> {
    const db = this.database.current
    const rows = await db
      .select({
        id: request.id,
        publicRef: request.publicRef,
        askedAt: request.createdAt,
        // Every request in the list was sent, so it has a time.
        expiresAt: sql<Date>`${request.expiresAt}`.mapWith(request.expiresAt),
        closed: request.closedByPatient,
        ended: sql<boolean>`${stateNow} IN ('CLOSED', 'EXPIRED') AND NOT ${request.closedByPatient}`,
      })
      .from(request)
      .where(eq(request.patientId, patientId))
      .orderBy(desc(request.createdAt))
      .limit(RECENT)
    const ids = rows.map(({ id }) => id)
    if (ids.length === 0) return []

    const [lines, sent, answers] = await Promise.all([
      this.#linesOf(ids),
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
          id: response.id,
          requestId: response.requestId,
          lineId: response.requestLineId,
          pharmacyId: response.pharmacyId,
          status: response.status,
          answeredAt: response.createdAt,
          withdrawnAt: response.supersededAt,
          shownAt: response.shownAt,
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
        lines: lines.get(row.id) ?? [],
        askedPharmacies: own.map(({ pharmacyId }) => pharmacyId),
        answersUntil: own.length > 0 ? new Date(last) : row.expiresAt,
        answers: answers.filter(({ requestId }) => requestId === row.id),
      }
    })
  }

  async #linesOf(requestIds: readonly string[]): Promise<ReadonlyMap<string, LineRow[]>> {
    const rows = await this.database.current
      .select({
        requestId: requestLine.requestId,
        id: requestLine.id,
        medicineId: requestLine.productId,
        packs: requestLine.quantity,
      })
      .from(requestLine)
      .where(inArray(requestLine.requestId, [...requestIds]))
      .orderBy(asc(requestLine.position))
    // Without the ID of the request: a pharmacy sees these lines too (INV-03).
    const lines = new Map<string, LineRow[]>()
    for (const { requestId, ...line } of rows) {
      lines.set(requestId, [...(lines.get(requestId) ?? []), line])
    }
    return lines
  }

  async markShown(answerIds: readonly string[]): Promise<ReadonlySet<string>> {
    if (answerIds.length === 0) return new Set()
    const db = this.database.current
    // In the order of their IDs, as everybody who locks several answers.
    const standing = db
      .select({ id: response.id })
      .from(response)
      .where(and(inArray(response.id, [...answerIds]), current))
      .orderBy(asc(response.id))
      .for('update')
    await db
      .update(response)
      .set({ shownAt: sql`now()` })
      .where(and(inArray(response.id, standing), isNull(response.shownAt), current))
    // Not only those of this call: another page of the same patient may have been faster.
    const rows = await db
      .select({ id: response.id })
      .from(response)
      .where(and(inArray(response.id, [...answerIds]), isNotNull(response.shownAt), current))
    return new Set(rows.map(({ id }) => id))
  }

  // Never return the patient, the request ID or the request state here (INV-03, FR-REQ-043).
  // It says "closed" when the time to answer is over or the patient has closed it. Both can happen
  // with and without a reservation, so it gives nothing away.
  async listForPharmacy(pharmacyId: string): Promise<BoardRow[]> {
    const db = this.database.current
    const rows = await db
      .select({
        id: broadcast.id,
        // Only to find its medicines. It is taken out below.
        requestId: broadcast.requestId,
        publicRef: request.publicRef,
        askedAt: broadcast.createdAt,
        answerUntil: broadcast.answerUntil,
        closed: sql<boolean>`NOT ${inTime} OR ${request.closedByPatient}`,
      })
      .from(broadcast)
      .innerJoin(request, eq(request.id, broadcast.requestId))
      .where(eq(broadcast.pharmacyId, pharmacyId))
      .orderBy(desc(broadcast.createdAt))
      .limit(ON_THE_BOARD)
    const ids = rows.map(({ requestId }) => requestId)
    if (ids.length === 0) return []
    const [lines, answers] = await Promise.all([
      this.#linesOf(ids),
      db
        .select({ lineId: response.requestLineId, status: response.status })
        .from(response)
        .where(and(inArray(response.requestId, ids), eq(response.pharmacyId, pharmacyId), current)),
    ])
    const given = new Map(answers.map(({ lineId, status }) => [lineId, status]))
    return rows.map(({ requestId, ...row }) => ({
      ...row,
      lines: (lines.get(requestId) ?? []).map((line) => ({
        id: line.id,
        medicineId: line.medicineId,
        packs: line.packs,
        answer: given.get(line.id) ?? null,
      })),
    }))
  }

  async findAsked(broadcastId: string, pharmacyId: string): Promise<AskedRequest | undefined> {
    const [row] = await this.#asked(eq(broadcast.id, broadcastId), pharmacyId).for('share')
    return row && this.#withLines(row)
  }

  async lockAsked(
    asked: { broadcastId: string } | { requestId: string },
    pharmacyId: string,
  ): Promise<AskedRequest | undefined> {
    const which =
      'broadcastId' in asked
        ? eq(broadcast.id, asked.broadcastId)
        : eq(broadcast.requestId, asked.requestId)
    const [row] = await this.#asked(which, pharmacyId)
    // Locks the request alone: also locking the joined rows would break the lock order. Only
    // the state can have changed since the first query.
    const state = row && (await this.lockState(row.requestId))
    return state && this.#withLines({ ...row, state })
  }

  #asked(which: SQL, pharmacyId: string) {
    return this.database.current
      .select({ requestId: request.id, patientId: request.patientId, state: stateNow, inTime })
      .from(broadcast)
      .innerJoin(request, eq(request.id, broadcast.requestId))
      .where(and(which, eq(broadcast.pharmacyId, pharmacyId)))
  }

  async #withLines(row: Omit<AskedRequest, 'lines'>): Promise<AskedRequest> {
    const lines = await this.#linesOf([row.requestId])
    return { ...row, lines: lines.get(row.requestId) ?? [] }
  }

  async addAnswers(
    { requestId, lines }: AskedRequest,
    { pharmacyId, accountId }: Member,
    answers: readonly GivenAnswer[],
  ): Promise<boolean> {
    const packs = new Map(lines.map((line) => [line.id, line.packs]))
    const added = await this.database.current
      .insert(response)
      .values(
        answers
          // Two members of staff who answer at once must meet at the same medicine first.
          .toSorted((one, two) => byId(one.lineId, two.lineId))
          .map(({ lineId, status }) => ({
            requestId,
            requestLineId: lineId,
            pharmacyId,
            status,
            quantity: status === 'AVAILABLE' ? packs.get(lineId) : null,
            answeredBy: accountId,
          })),
      )
      .onConflictDoNothing()
      .returning({ id: response.id })
    return added.length === answers.length
  }

  async currentAnswer(lineId: string, pharmacyId: string): Promise<AnswerStatus | undefined> {
    const [row] = await this.database.current
      .select({ status: response.status })
      .from(response)
      .where(and(eq(response.requestLineId, lineId), eq(response.pharmacyId, pharmacyId), current))
    return row?.status
  }

  async isHeldAt(lineId: string, pharmacyId: string): Promise<boolean> {
    const [row] = await this.database.current
      .select({ isHeld: sql<boolean>`discovery.is_held_at(${requestLine.id}, ${pharmacyId})` })
      .from(requestLine)
      .where(eq(requestLine.id, lineId))
    return row?.isHeld === true
  }

  async replaceAnswers(
    asked: AskedRequest,
    member: Member,
    answers: readonly GivenAnswer[],
  ): Promise<void> {
    const db = this.database.current
    const which = and(
      inArray(
        response.requestLineId,
        answers.map(({ lineId }) => lineId),
      ),
      eq(response.pharmacyId, member.pharmacyId),
      current,
    )
    // The patient may just be shown them, and that locks them in the same order.
    await db
      .select({ id: response.id })
      .from(response)
      .where(which)
      .orderBy(asc(response.id))
      .for('update')
    await db
      .update(response)
      .set({ supersededAt: sql`now()` })
      .where(which)
    if (!(await this.addAnswers(asked, member, answers))) {
      throw new Error('The answers were not replaced')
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

  async offersOf(
    requestId: string,
    pharmacyId: string,
    lineIds: readonly string[],
  ): Promise<Offer[]> {
    return this.database.current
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
          inArray(response.requestLineId, [...lineIds]),
          eq(response.status, 'AVAILABLE'),
          isNotNull(response.shownAt),
          current,
        ),
      )
      .orderBy(asc(requestLine.productId))
  }

  async settle(requestId: string): Promise<void> {
    await this.database.current
      .update(request)
      .set({ state: settledState })
      .where(eq(request.id, requestId))
  }

  async reopen(requestId: string, until: Date, most: number): Promise<boolean> {
    const end = sql`${until.toISOString()}::timestamptz`
    const changed = await this.database.current
      .update(request)
      .set({
        state: 'OPEN',
        expiresAt: sql`greatest(${request.expiresAt}, ${end})`,
        reopened: sql`${request.reopened} + 1`,
      })
      .where(
        and(
          eq(request.id, requestId),
          inArray(request.state, NOT_OVER),
          // Whoever has that much time anyway has not used up one of the times.
          or(eq(request.state, 'HOLDING'), lt(request.expiresAt, end)),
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

  async markClosed(requestId: string): Promise<void> {
    await this.database.current
      .update(request)
      .set({ state: 'CLOSED', closedByPatient: true })
      .where(eq(request.id, requestId))
  }

  async askedPharmacies(requestId: string): Promise<string[]> {
    const rows = await this.database.current
      .select({ id: broadcast.pharmacyId })
      .from(broadcast)
      .where(eq(broadcast.requestId, requestId))
    return rows.map(({ id }) => id)
  }
}
