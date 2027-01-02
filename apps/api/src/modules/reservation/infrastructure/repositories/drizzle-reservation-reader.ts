import { Database } from '@dawa/database'
import { reservation, reservationLine } from '@dawa/database/reservation'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray, max, or, sql } from 'drizzle-orm'

import type {
  ActiveRow,
  CollectedRow,
  Ending,
  OverdueRow,
  OverRow,
  PatientEndedRow,
  PatientRow,
  ReservationReader,
} from '@/modules/reservation/application/ports/reservation-reader.js'
import type { SQL } from 'drizzle-orm'

const ACTIVE = ['PENDING_CONFIRMATION', 'CONFIRMED'] as const
const LIVE = [...ACTIVE, 'COLLECTED'] as const
const ENDED = [
  'DECLINED',
  'LAPSED',
  'EXPIRED',
  'NOT_DISPENSED',
  'CANCELLED_BY_PATIENT',
  'CANCELLED_BY_PHARMACY',
] as const
const OVER = [...ENDED, 'COLLECTED'] as const

/** The state, for queries that ask only for these states. */
const stateIn = <S extends string>(_states: readonly S[]) => sql<S>`${reservation.state}`
/** Two states can each come from two sides. Only for reservations that are over. */
const ending = sql<Ending | 'COLLECTED'>`CASE ${reservation.state}
  WHEN 'CANCELLED_BY_PATIENT' THEN
    CASE WHEN ${reservation.endedBy} IS NULL THEN 'CANCELLED' ELSE 'NOT_TAKEN' END
  WHEN 'CANCELLED_BY_PHARMACY' THEN
    CASE WHEN ${reservation.endedBy} IS NULL THEN 'STOPPED' ELSE 'CALLED_OFF' END
  ELSE ${reservation.state} END`
/** The database sets it for every ended reservation (`reservation_ended_check`). */
const endedAt = sql<Date>`${reservation.endedAt}`.mapWith(reservation.endedAt)
/** A collected reservation has the time of the collection instead. */
const overAt = sql<Date>`coalesce(${reservation.endedAt}, ${reservation.collectedAt})`.mapWith(
  reservation.endedAt,
)

/** Null for a collected one. */
const endsAt = sql<Date | null>`reservation.ends_at("reservation")`.mapWith(reservation.expiresAt)

@Injectable()
export class DrizzleReservationReader implements ReservationReader {
  constructor(private readonly database: Database) {}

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
        endsAt,
        remindAt: reservation.remindAt,
        setAsideAt: reservation.confirmedAt,
        collectedAt: reservation.collectedAt,
      })
      .from(reservation)
      .where(and(inArray(reservation.requestId, [...requestIds]), inArray(reservation.state, LIVE)))
      .orderBy(desc(reservation.createdAt))
    return this.#withMedicines(await this.#withLineIds(rows))
  }

  async waitsUntil(id: string): Promise<Date | undefined> {
    const [row] = await this.database.current
      .select({ until: reservation.confirmBy })
      .from(reservation)
      .where(
        and(
          eq(reservation.id, id),
          eq(reservation.state, 'PENDING_CONFIRMATION'),
          sql`${reservation.confirmBy} > now()`,
        ),
      )
    return row?.until
  }

  async listCollected(patientId: string, days: number): Promise<CollectedRow[]> {
    return this.database.current
      .select({
        requestId: reservation.requestId,
        pharmacyId: reservation.pharmacyId,
        medicineId: reservationLine.productId,
        collectedAt: sql<Date>`${reservation.collectedAt}`.mapWith(reservation.collectedAt),
      })
      .from(reservation)
      .innerJoin(reservationLine, eq(reservationLine.reservationId, reservation.id))
      .where(
        and(
          eq(reservation.patientId, patientId),
          eq(reservation.state, 'COLLECTED'),
          eq(reservationLine.isKeptBack, false),
          sql`${reservation.collectedAt} > now() - make_interval(days => ${days}::int)`,
        ),
      )
      .orderBy(desc(reservation.collectedAt), asc(reservationLine.requestLineId))
  }

  async pharmaciesHolding(medicineId: string): Promise<string[]> {
    const rows = await this.#holding(medicineId)
    return rows.map(({ pharmacyId }) => pharmacyId)
  }

  async holdsUntil(medicineId: string, pharmacyId: string): Promise<Date | undefined> {
    const [row] = await this.#holding(medicineId, eq(reservation.pharmacyId, pharmacyId))
    return row?.until
  }

  async #holding(medicineId: string, condition?: SQL) {
    return this.database.current
      .select({
        pharmacyId: reservation.pharmacyId,
        until: sql<Date>`max(${endsAt})`.mapWith(reservation.expiresAt),
      })
      .from(reservation)
      .innerJoin(reservationLine, eq(reservationLine.reservationId, reservation.id))
      .where(
        and(
          eq(reservationLine.productId, medicineId),
          inArray(reservation.state, ACTIVE),
          sql`${endsAt} > now()`,
          condition,
        ),
      )
      .groupBy(reservation.pharmacyId)
      .orderBy(reservation.pharmacyId)
  }

  async pharmaciesOf(patientId: string, days: number): Promise<string[]> {
    const rows = await this.database.current
      .select({ pharmacyId: reservation.pharmacyId })
      .from(reservation)
      .where(
        and(
          eq(reservation.patientId, patientId),
          sql`${reservation.createdAt} > now() - make_interval(days => ${days}::int)`,
        ),
      )
      .groupBy(reservation.pharmacyId)
      .orderBy(desc(max(reservation.createdAt)), asc(reservation.pharmacyId))
    return rows.map(({ pharmacyId }) => pharmacyId)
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
        ending: sql<Ending>`${ending}`,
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
      .select({ id: reservation.id, ending, endedAt: overAt })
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
        isKeptBack: reservationLine.isKeptBack,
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
      medicines: (lines.get(row.id) ?? []).map(({ medicineId, packs, isKeptBack }) => ({
        medicineId,
        packs,
        isKeptBack,
      })),
    }))
  }

  async listOverdue(): Promise<OverdueRow[]> {
    return this.database.current
      .select({
        id: reservation.id,
        requestId: reservation.requestId,
        pharmacyId: reservation.pharmacyId,
      })
      .from(reservation)
      .where(
        // Written out, so that both small indexes can be used.
        or(
          and(
            eq(reservation.state, 'PENDING_CONFIRMATION'),
            sql`${reservation.confirmBy} <= now()`,
          ),
          and(eq(reservation.state, 'CONFIRMED'), sql`${reservation.expiresAt} <= now()`),
        ),
      )
      .orderBy(asc(endsAt))
      .limit(200)
  }

  async findByCode(pharmacyId: string, code: string): Promise<ActiveRow | undefined> {
    const [row] = await this.#activeWhere(
      and(
        eq(reservation.pharmacyId, pharmacyId),
        eq(reservation.pickupCode, code),
        eq(reservation.state, 'CONFIRMED'),
        sql`${reservation.expiresAt} > now()`,
      ),
    )
    return row
  }

  // Never select the patient or the pickup code here (INV-03).
  async #activeWhere(condition: SQL | undefined): Promise<ActiveRow[]> {
    const rows = await this.database.current
      .select({
        id: reservation.id,
        state: stateIn(ACTIVE),
        reservedAt: reservation.createdAt,
        endsAt,
      })
      .from(reservation)
      .where(and(inArray(reservation.state, ACTIVE), condition))
      .orderBy(asc(reservation.createdAt))
    return this.#withMedicines(rows)
  }
}
