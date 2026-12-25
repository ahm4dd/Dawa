import {
  broadcast,
  Database,
  pharmacy,
  product,
  request,
  requestLine,
  response,
} from '@dawa/database'
import { Injectable } from '@nestjs/common'
import { and, asc, count, desc, eq, inArray, isNull } from 'drizzle-orm'

import { DomainError } from '@/shared-kernel/domain-error.js'

import type {
  AskedLine,
  BoardEntry,
  NewRequest,
  Offer,
  PatientRequestView,
  RequestRepository,
} from '@/modules/discovery/application/request.repository.js'
import type { AnswerStatus, RequestState } from '@/modules/discovery/domain/request.js'

const medicine = {
  id: product.id,
  name: product.name,
  strength: product.strength,
  form: product.form,
}
const current = isNull(response.supersededAt)

@Injectable()
export class DrizzleRequestRepository implements RequestRepository {
  constructor(private readonly database: Database) {}

  async open(input: NewRequest): Promise<string> {
    const db = this.database.current
    const [row] = await db
      .insert(request)
      .values({ patientId: input.patientId })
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

  async listForPatient(patientId: string, maxOffers: number): Promise<PatientRequestView[]> {
    const db = this.database.current
    const rows = await db
      .select({
        id: request.id,
        medicine,
        packs: requestLine.quantity,
        askedAt: request.createdAt,
      })
      .from(request)
      .innerJoin(requestLine, eq(requestLine.requestId, request.id))
      .innerJoin(product, eq(product.id, requestLine.productId))
      .where(eq(request.patientId, patientId))
      .orderBy(desc(request.createdAt))
      .limit(20)
    const ids = rows.map(({ id }) => id)
    if (ids.length === 0) return []

    const [asked, answers] = await Promise.all([
      db
        .select({ requestId: broadcast.requestId, total: count() })
        .from(broadcast)
        .where(inArray(broadcast.requestId, ids))
        .groupBy(broadcast.requestId),
      db
        .select({
          requestId: response.requestId,
          status: response.status,
          id: pharmacy.id,
          number: pharmacy.number,
        })
        .from(response)
        .innerJoin(pharmacy, eq(pharmacy.id, response.pharmacyId))
        .where(and(inArray(response.requestId, ids), current))
        .orderBy(asc(response.createdAt)),
    ])
    return rows.map((row) => {
      const own = answers.filter(({ requestId }) => requestId === row.id)
      return {
        ...row,
        asked: asked.find(({ requestId }) => requestId === row.id)?.total ?? 0,
        answered: own.length,
        offers: own
          .filter(({ status }) => status === 'AVAILABLE')
          .slice(0, maxOffers)
          .map(({ id, number }) => ({ id, number })),
      }
    })
  }

  // Never select the patient, the request ID or the request state here (INV-03, FR-REQ-043).
  async listForPharmacy(pharmacyId: string): Promise<BoardEntry[]> {
    return this.database.current
      .select({
        id: broadcast.id,
        medicine,
        packs: requestLine.quantity,
        askedAt: broadcast.createdAt,
        answer: response.status,
      })
      .from(broadcast)
      .innerJoin(requestLine, eq(requestLine.requestId, broadcast.requestId))
      .innerJoin(product, eq(product.id, requestLine.productId))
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
    const [row] = await this.database.current
      .select({
        requestId: request.id,
        patientId: request.patientId,
        state: request.state,
        lineId: requestLine.id,
        packs: requestLine.quantity,
      })
      .from(broadcast)
      .innerJoin(request, eq(request.id, broadcast.requestId))
      .innerJoin(requestLine, eq(requestLine.requestId, request.id))
      .where(and(eq(broadcast.id, broadcastId), eq(broadcast.pharmacyId, pharmacyId)))
      .for('share')
    return row
  }

  async addAnswer(line: AskedLine, pharmacyId: string, status: AnswerStatus): Promise<boolean> {
    const added = await this.database.current
      .insert(response)
      .values({
        requestId: line.requestId,
        requestLineId: line.lineId,
        pharmacyId,
        status,
        quantity: status === 'AVAILABLE' ? line.packs : null,
      })
      .onConflictDoNothing()
      .returning({ id: response.id })
    return added.length > 0
  }

  async lockState(requestId: string, patientId: string): Promise<RequestState | undefined> {
    const [row] = await this.database.current
      .select({ state: request.state })
      .from(request)
      .where(and(eq(request.id, requestId), eq(request.patientId, patientId)))
      .for('update')
    return row?.state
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
    const changed = await this.database.current
      .update(request)
      .set({ state: 'SATISFIED' })
      .where(and(eq(request.id, requestId), eq(request.state, 'OPEN')))
      .returning({ id: request.id })
    if (changed.length === 0) {
      throw new DomainError('already-reserved', 'This request already has a reservation')
    }
  }
}
