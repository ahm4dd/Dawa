import { Database } from '@dawa/database'
import { reservation, reservationLine } from '@dawa/database/reservation'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'

import type { Offer } from '@/modules/discovery/index.js'
import type {
  DeclineReason,
  Hold,
  NewReservation,
  Owner,
  PatientEndedRow,
  PatientRow,
  OverRow,
  ActiveRow,
  ReservationRepository,
} from '@/modules/reservation/application/ports/reservation.repository.js'
import type { Member } from '@/shared-kernel/actor.js'
import type { SQL } from 'drizzle-orm'

const ACTIVE = ['PENDING_CONFIRMATION', 'CONFIRMED'] as const
const LIVE = [...ACTIVE, 'COLLECTED'] as const
const ENDED = ['DECLINED', 'CANCELLED_BY_PATIENT', 'CANCELLED_BY_PHARMACY'] as const
const OVER = [...ENDED, 'COLLECTED'] as const

/** The state, for queries that ask only for these states. */
const stateIn = <S extends string>(_states: readonly S[]) => sql<S>`${reservation.state}`
/** The database sets it for every ended reservation (`reservation_ended_check`). */
const endedAt = sql<Date>`${reservation.endedAt}`.mapWith(reservation.endedAt)
/** A collected reservation has the time of the collection instead. */
const overAt = sql<Date>`coalesce(${reservation.endedAt}, ${reservation.collectedAt})`.mapWith(
  reservation.endedAt,
)

@Injectable()
export class DrizzleReservationRepository implements ReservationRepository {
  constructor(private readonly database: Database) {}

  async create(input: NewReservation): Promise<string | undefined> {
    const [row] = await this.database.current
      .insert(reservation)
      .values(input)
      .onConflictDoNothing()
      .returning({ id: reservation.id })
    return row?.id
  }

  async addLines(reservationId: string, requestId: string, offers: Offer[]): Promise<void> {
    await this.database.current
      .insert(reservationLine)
      .values(offers.map((offer) => ({ ...offer, reservationId, requestId })))
  }

  async isAnyHeld(requestLineIds: readonly string[]): Promise<boolean> {
    const held = await this.database.current
      .select({ id: reservationLine.requestLineId })
      .from(reservationLine)
      .where(
        and(inArray(reservationLine.requestLineId, [...requestLineIds]), reservationLine.holdsLine),
      )
      .limit(1)
    return held.length > 0
  }

  async linesOf(reservationId: string): Promise<string[]> {
    const lines = await this.#linesOf([reservationId])
    return (lines.get(reservationId) ?? []).map(({ lineId }) => lineId)
  }

  async listForPatient(requestIds: readonly string[]): Promise<PatientRow[]> {
    if (requestIds.length === 0) return []
    const rows = await this.database.current
      .select({
        id: reservation.id,
        requestId: reservation.requestId,
        pharmacyId: reservation.pharmacyId,
        state: stateIn(LIVE),
        pickupCode: reservation.pickupCode,
        reservedAt: reservation.createdAt,
        setAsideAt: reservation.confirmedAt,
        collectedAt: reservation.collectedAt,
      })
      .from(reservation)
      .where(and(inArray(reservation.requestId, [...requestIds]), inArray(reservation.state, LIVE)))
      .orderBy(desc(reservation.createdAt))
    return this.#withLineIds(rows)
  }

  async listActiveForPharmacy(pharmacyId: string): Promise<ActiveRow[]> {
    return this.#activeWhere(eq(reservation.pharmacyId, pharmacyId))
  }

  async listEndedForPatient(requestIds: readonly string[]): Promise<PatientEndedRow[]> {
    if (requestIds.length === 0) return []
    const rows = await this.database.current
      .select({
        id: reservation.id,
        requestId: reservation.requestId,
        pharmacyId: reservation.pharmacyId,
        state: stateIn(ENDED),
        reservedAt: reservation.createdAt,
        setAsideAt: reservation.confirmedAt,
        endedAt,
      })
      .from(reservation)
      .where(
        and(inArray(reservation.requestId, [...requestIds]), inArray(reservation.state, ENDED)),
      )
      .orderBy(desc(reservation.endedAt))
    return this.#withLineIds(rows)
  }

  // Never select the patient, the request or the pickup code here (INV-03).
  async listEndedForPharmacy(pharmacyId: string): Promise<OverRow[]> {
    const rows = await this.database.current
      .select({ id: reservation.id, state: stateIn(OVER), endedAt: overAt })
      .from(reservation)
      .where(and(eq(reservation.pharmacyId, pharmacyId), inArray(reservation.state, OVER)))
      .orderBy(desc(overAt))
      .limit(20)
    return this.#withMedicines(rows)
  }

  /** Read apart, so that a limit counts reservations and not medicines. */
  async #linesOf(reservationIds: readonly string[]) {
    if (reservationIds.length === 0) return new Map<string, never[]>()
    const rows = await this.database.current
      .select({
        reservationId: reservationLine.reservationId,
        lineId: reservationLine.requestLineId,
        medicineId: reservationLine.productId,
        packs: reservationLine.quantity,
      })
      .from(reservationLine)
      .where(inArray(reservationLine.reservationId, [...reservationIds]))
    return Map.groupBy(rows, ({ reservationId }) => reservationId)
  }

  async #withLineIds<Row extends { readonly id: string }>(rows: readonly Row[]) {
    const lines = await this.#linesOf(rows.map(({ id }) => id))
    return rows.map((row) => ({
      ...row,
      lineIds: (lines.get(row.id) ?? []).map(({ lineId }) => lineId),
    }))
  }

  async #withMedicines<Row extends { readonly id: string }>(rows: readonly Row[]) {
    const lines = await this.#linesOf(rows.map(({ id }) => id))
    return rows.map((row) => ({
      ...row,
      medicines: (lines.get(row.id) ?? []).map(({ medicineId, packs }) => ({ medicineId, packs })),
    }))
  }

  async requestOf(reservationId: string, owner: Owner): Promise<string | undefined> {
    const [row] = await this.database.current
      .select({ requestId: reservation.requestId })
      .from(reservation)
      .where(
        and(
          eq(reservation.id, reservationId),
          'patientId' in owner
            ? eq(reservation.patientId, owner.patientId)
            : eq(reservation.pharmacyId, owner.pharmacyId),
        ),
      )
    return row?.requestId
  }

  async findByCode(pharmacyId: string, code: string): Promise<ActiveRow | undefined> {
    const [row] = await this.#activeWhere(
      and(
        eq(reservation.pharmacyId, pharmacyId),
        eq(reservation.pickupCode, code),
        eq(reservation.state, 'CONFIRMED'),
      ),
    )
    return row
  }

  async confirm(
    { pharmacyId, accountId }: Member,
    reservationId: string,
    { at, expiresAt, paramVersion }: Hold,
  ): Promise<string | undefined> {
    const [row] = await this.database.current
      .update(reservation)
      .set({ state: 'CONFIRMED', confirmedAt: at, expiresAt, paramVersion, confirmedBy: accountId })
      .where(
        and(
          eq(reservation.id, reservationId),
          eq(reservation.pharmacyId, pharmacyId),
          eq(reservation.state, 'PENDING_CONFIRMATION'),
        ),
      )
      .returning({ patientId: reservation.patientId })
    return row?.patientId
  }

  async collect(
    { pharmacyId, accountId }: Member,
    reservationId: string,
    code: string,
    at: Date,
  ): Promise<string | undefined> {
    const [row] = await this.database.current
      .update(reservation)
      .set({ state: 'COLLECTED', collectedAt: at, collectedBy: accountId })
      .where(
        and(
          eq(reservation.id, reservationId),
          eq(reservation.pharmacyId, pharmacyId),
          eq(reservation.pickupCode, code),
          eq(reservation.state, 'CONFIRMED'),
        ),
      )
      .returning({ patientId: reservation.patientId })
    return row?.patientId
  }

  async decline(
    { pharmacyId, accountId }: Member,
    reservationId: string,
    declineReason: DeclineReason,
    at: Date,
  ): Promise<string | undefined> {
    const [row] = await this.database.current
      .update(reservation)
      .set({ state: 'DECLINED', declineReason, endedAt: at, declinedBy: accountId })
      .where(
        and(
          eq(reservation.id, reservationId),
          eq(reservation.pharmacyId, pharmacyId),
          eq(reservation.state, 'PENDING_CONFIRMATION'),
        ),
      )
      .returning({ patientId: reservation.patientId })
    return row?.patientId
  }

  async listOpenAt(pharmacyId: string): Promise<{ id: string; requestId: string }[]> {
    return this.database.current
      .select({ id: reservation.id, requestId: reservation.requestId })
      .from(reservation)
      .where(and(eq(reservation.pharmacyId, pharmacyId), inArray(reservation.state, ACTIVE)))
      .orderBy(asc(reservation.requestId))
  }

  async stop(reservationId: string, at: Date): Promise<string | undefined> {
    const [row] = await this.database.current
      .update(reservation)
      .set({ state: 'CANCELLED_BY_PHARMACY', cancelReason: 'PHARMACY_INACTIVE', endedAt: at })
      .where(and(eq(reservation.id, reservationId), inArray(reservation.state, ACTIVE)))
      .returning({ patientId: reservation.patientId })
    return row?.patientId
  }

  async cancel(patientId: string, reservationId: string, at: Date): Promise<string | undefined> {
    const [row] = await this.database.current
      .update(reservation)
      .set({ state: 'CANCELLED_BY_PATIENT', endedAt: at })
      .where(
        and(
          eq(reservation.id, reservationId),
          eq(reservation.patientId, patientId),
          inArray(reservation.state, ACTIVE),
        ),
      )
      .returning({ pharmacyId: reservation.pharmacyId })
    return row?.pharmacyId
  }

  // Never select the patient or the pickup code here (INV-03).
  async #activeWhere(condition: SQL | undefined): Promise<ActiveRow[]> {
    const rows = await this.database.current
      .select({ id: reservation.id, state: stateIn(ACTIVE), reservedAt: reservation.createdAt })
      .from(reservation)
      .where(and(inArray(reservation.state, ACTIVE), condition))
      .orderBy(asc(reservation.createdAt))
    return this.#withMedicines(rows)
  }
}
