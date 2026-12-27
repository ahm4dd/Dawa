import { Database } from '@dawa/database'
import { broadcast, request, response } from '@dawa/database/discovery'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray, isNotNull, isNull, not, or, sql } from 'drizzle-orm'

import { linesOf } from './request-lines.js'
import { current, inTime, NOT_OVER, offeredColumns, stateNow, toOffered } from './request-sql.js'

import type {
  BoardRow,
  PatientRow,
  RequestReader,
} from '@/modules/discovery/application/ports/request-reader.js'
import type { SQL } from 'drizzle-orm'

/** How many a patient sees of those that are over. What still runs is always shown. */
const OVER_FOR_PATIENT = 20
/** How many a pharmacy sees of those that are closed. Open ones are always shown. */
const CLOSED_ON_THE_BOARD = 50

/** A request can be closed while one of its medicines still waits for the patient. */
const isRunning = sql`(${inArray(stateNow, NOT_OVER)}
  OR discovery.has_active_reservation(${request.id}))`
/** For a pharmacy, only the time and the patient close a request (FR-REQ-043). */
const isClosed = sql<boolean>`(NOT ${inTime} OR ${request.closedByPatient})`

@Injectable()
export class DrizzleRequestReader implements RequestReader {
  constructor(private readonly database: Database) {}

  async shownTo(patientId: string): Promise<string[]> {
    const rows = await this.database.current
      .select({ id: request.id })
      .from(request)
      .where(this.#isShownTo(patientId))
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
      .where(this.#isShownTo(patientId))
      .orderBy(desc(request.createdAt))
    const ids = rows.map(({ id }) => id)
    if (ids.length === 0) return []

    const [lines, sent, answers] = await Promise.all([
      linesOf(this.database, ids),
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
          ...offeredColumns,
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
        answers: answers
          .filter(({ requestId }) => requestId === row.id)
          .map(({ medicineId, packs, ...answer }) => ({
            ...answer,
            offered: toOffered({ medicineId, packs }),
          })),
      }
    })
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
    const newestClosed = db
      .select({ id: broadcast.id })
      .from(broadcast)
      .innerJoin(request, eq(request.id, broadcast.requestId))
      .where(and(eq(broadcast.pharmacyId, pharmacyId), isClosed))
      .orderBy(desc(broadcast.createdAt))
      .limit(CLOSED_ON_THE_BOARD)
    const rows = await db
      .select({
        id: broadcast.id,
        // Only to find its medicines. It is taken out below.
        requestId: broadcast.requestId,
        publicRef: request.publicRef,
        askedAt: broadcast.createdAt,
        answerUntil: broadcast.answerUntil,
        closed: isClosed,
      })
      .from(broadcast)
      .innerJoin(request, eq(request.id, broadcast.requestId))
      .where(
        and(
          eq(broadcast.pharmacyId, pharmacyId),
          or(not(isClosed), inArray(broadcast.id, newestClosed)),
        ),
      )
      .orderBy(desc(broadcast.createdAt))
    const ids = rows.map(({ requestId }) => requestId)
    if (ids.length === 0) return []
    const [lines, answers] = await Promise.all([
      linesOf(this.database, ids),
      db
        .select({ lineId: response.requestLineId, status: response.status, ...offeredColumns })
        .from(response)
        .where(and(inArray(response.requestId, ids), eq(response.pharmacyId, pharmacyId), current)),
    ])
    const given = new Map(answers.map((answer) => [answer.lineId, answer]))
    return rows.map(({ requestId, ...row }) => ({
      ...row,
      lines: (lines.get(requestId) ?? []).map((line) => {
        const own = given.get(line.id)
        return { ...line, answer: own?.status ?? null, offered: own ? toOffered(own) : null }
      }),
    }))
  }

  async patientsAskingAt(pharmacyId: string): Promise<string[]> {
    const rows = await this.database.current
      .selectDistinct({ patientId: request.patientId })
      .from(request)
      .innerJoin(broadcast, eq(broadcast.requestId, request.id))
      .where(and(eq(broadcast.pharmacyId, pharmacyId), inArray(request.state, NOT_OVER)))
    return rows.map(({ patientId }) => patientId)
  }

  async askedPharmacies(requestId: string): Promise<string[]> {
    const rows = await this.database.current
      .select({ id: broadcast.pharmacyId })
      .from(broadcast)
      .where(eq(broadcast.requestId, requestId))
    return rows.map(({ id }) => id)
  }

  /** Everything that still runs, and the newest of what is over. */
  #isShownTo(patientId: string): SQL | undefined {
    const newestOver = this.database.current
      .select({ id: request.id })
      .from(request)
      .where(and(eq(request.patientId, patientId), not(isRunning)))
      .orderBy(desc(request.createdAt))
      .limit(OVER_FOR_PATIENT)
    return and(eq(request.patientId, patientId), or(isRunning, inArray(request.id, newestOver)))
  }
}
