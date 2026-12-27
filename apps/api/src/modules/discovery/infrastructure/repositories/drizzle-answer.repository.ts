import { Database } from '@dawa/database'
import { broadcast, request, requestLine, response } from '@dawa/database/discovery'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, inArray, isNotNull, sql } from 'drizzle-orm'

import { linesOf } from './request-lines.js'
import { current, inTime, offeredColumns, stateNow } from './request-sql.js'

import type {
  AnswerRepository,
  AskedRequest,
  CurrentAnswer,
  GivenAnswer,
  Offer,
} from '@/modules/discovery/application/ports/answer.repository.js'
import type { RequestState } from '@/modules/discovery/domain/aggregates/request.js'
import type { Member } from '@/shared-kernel/actor.js'

const byId = (one: string, two: string): number => (one < two ? -1 : 1)

@Injectable()
export class DrizzleAnswerRepository implements AnswerRepository {
  constructor(private readonly database: Database) {}

  async findAsked(
    asked: { broadcastId: string } | { requestId: string },
    pharmacyId: string,
  ): Promise<AskedRequest | undefined> {
    const which =
      'broadcastId' in asked
        ? eq(broadcast.id, asked.broadcastId)
        : eq(broadcast.requestId, asked.requestId)
    const [row] = await this.database.current
      .select({ requestId: request.id, patientId: request.patientId, inTime })
      .from(broadcast)
      .innerJoin(request, eq(request.id, broadcast.requestId))
      .where(and(which, eq(broadcast.pharmacyId, pharmacyId)))
    return row && this.#withLines(row)
  }

  async shareAsked(
    broadcastId: string,
    pharmacyId: string,
  ): Promise<(AskedRequest & { state: RequestState }) | undefined> {
    const [row] = await this.database.inTransaction
      .select({ requestId: request.id, patientId: request.patientId, state: stateNow, inTime })
      .from(broadcast)
      .innerJoin(request, eq(request.id, broadcast.requestId))
      .where(and(eq(broadcast.id, broadcastId), eq(broadcast.pharmacyId, pharmacyId)))
      .for('share')
    return row && this.#withLines(row)
  }

  async #withLines<Row extends { requestId: string }>(
    row: Row,
  ): Promise<Row & Pick<AskedRequest, 'lines'>> {
    const lines = await linesOf(this.database, [row.requestId])
    return { ...row, lines: lines.get(row.requestId) ?? [] }
  }

  async add(
    { requestId, lines }: AskedRequest,
    { pharmacyId, accountId }: Member,
    answers: readonly GivenAnswer[],
  ): Promise<boolean> {
    const asked = new Map(lines.map((line) => [line.id, line]))
    /** Which medicine and how much of it. Nothing if the answer is not positive (BR-01). */
    const offeredBy = (answer: GivenAnswer) => {
      const line = asked.get(answer.lineId)
      if (answer.status === 'ALTERNATIVE')
        return { productId: answer.medicineId, quantity: answer.packs }
      if (answer.status === 'PARTIAL')
        return { productId: line?.medicineId, quantity: answer.packs }
      return answer.status === 'AVAILABLE'
        ? { productId: line?.medicineId, quantity: line?.packs }
        : {}
    }
    const added = await this.database.current
      .insert(response)
      .values(
        answers
          // Two members of staff who answer at once must meet at the same medicine first.
          .toSorted((one, two) => byId(one.lineId, two.lineId))
          .map((answer) => ({
            requestId,
            requestLineId: answer.lineId,
            pharmacyId,
            status: answer.status,
            ...offeredBy(answer),
            answeredBy: accountId,
          })),
      )
      .onConflictDoNothing()
      .returning({ id: response.id })
    return added.length === answers.length
  }

  async current(lineId: string, pharmacyId: string): Promise<CurrentAnswer | undefined> {
    const [row] = await this.database.current
      .select({ status: response.status, ...offeredColumns })
      .from(response)
      .where(and(eq(response.requestLineId, lineId), eq(response.pharmacyId, pharmacyId), current))
    return row
  }

  async isHeldAt(lineId: string, pharmacyId: string): Promise<boolean> {
    const [row] = await this.database.current
      .select({ isHeld: sql<boolean>`discovery.is_held_at(${requestLine.id}, ${pharmacyId})` })
      .from(requestLine)
      .where(eq(requestLine.id, lineId))
    return row?.isHeld === true
  }

  async replace(
    asked: AskedRequest,
    member: Member,
    answers: readonly GivenAnswer[],
  ): Promise<void> {
    const db = this.database.inTransaction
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
    if (!(await this.add(asked, member, answers))) {
      throw new Error('The answers were not replaced')
    }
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
        // The check of the database makes sure that a positive answer names one.
        productId: sql<string>`${response.productId}`,
        quantity: sql<number>`${response.quantity}`,
        mustAccept: inArray(response.status, ['PARTIAL', 'ALTERNATIVE']).mapWith(Boolean),
      })
      .from(response)
      .where(
        and(
          eq(response.requestId, requestId),
          eq(response.pharmacyId, pharmacyId),
          inArray(response.requestLineId, [...lineIds]),
          inArray(response.status, ['AVAILABLE', 'PARTIAL', 'ALTERNATIVE']),
          isNotNull(response.shownAt),
          current,
        ),
      )
      .orderBy(asc(response.productId))
  }
}
