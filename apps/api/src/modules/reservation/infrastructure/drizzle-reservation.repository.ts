import { Database } from '@dawa/database'
import { product } from '@dawa/database/catalogue'
import { pharmacy, pharmacyCard } from '@dawa/database/pharmacy'
import { reservation, reservationLine } from '@dawa/database/reservation'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'

import type { Offer } from '@/modules/discovery/index.js'
import type {
  DeclineReason,
  NewReservation,
  Owner,
  PatientEndedView,
  PatientReservationView,
  PharmacyEndedView,
  PharmacyReservationView,
  ReservationRepository,
} from '@/modules/reservation/application/reservation.repository.js'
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

const medicine = {
  id: product.id,
  name: product.name,
  strength: product.strength,
  form: product.form,
  // Medicines from before the official list have none.
  officialForm: sql<string>`coalesce(${product.officialForm}, '')`,
  route: sql<string>`coalesce(${product.route}, '')`,
}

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

  async listForPatient(patientId: string): Promise<PatientReservationView[]> {
    return this.database.current
      .select({
        id: reservation.id,
        requestId: reservation.requestId,
        pharmacy: pharmacyCard,
        state: stateIn(LIVE),
        pickupCode: reservation.pickupCode,
        reservedAt: reservation.createdAt,
        setAsideAt: reservation.confirmedAt,
        collectedAt: reservation.collectedAt,
      })
      .from(reservation)
      .innerJoin(pharmacy, eq(pharmacy.id, reservation.pharmacyId))
      .where(and(eq(reservation.patientId, patientId), inArray(reservation.state, LIVE)))
      .orderBy(desc(reservation.createdAt))
      .limit(20)
  }

  async listActiveForPharmacy(pharmacyId: string): Promise<PharmacyReservationView[]> {
    return this.#activeWhere(eq(reservation.pharmacyId, pharmacyId))
  }

  async listEndedForPatient(patientId: string): Promise<PatientEndedView[]> {
    return this.database.current
      .select({
        id: reservation.id,
        requestId: reservation.requestId,
        pharmacy: { id: pharmacy.id, number: pharmacy.number },
        state: stateIn(ENDED),
        reservedAt: reservation.createdAt,
        setAsideAt: reservation.confirmedAt,
        endedAt,
      })
      .from(reservation)
      .innerJoin(pharmacy, eq(pharmacy.id, reservation.pharmacyId))
      .where(and(eq(reservation.patientId, patientId), inArray(reservation.state, ENDED)))
      .orderBy(desc(reservation.endedAt))
      .limit(20)
  }

  // Never select the patient, the request or the pickup code here (INV-03).
  async listEndedForPharmacy(pharmacyId: string): Promise<PharmacyEndedView[]> {
    return this.database.current
      .select({
        id: reservation.id,
        medicine,
        packs: reservationLine.quantity,
        state: stateIn(OVER),
        endedAt: overAt,
      })
      .from(reservation)
      .innerJoin(reservationLine, eq(reservationLine.reservationId, reservation.id))
      .innerJoin(product, eq(product.id, reservationLine.productId))
      .where(and(eq(reservation.pharmacyId, pharmacyId), inArray(reservation.state, OVER)))
      .orderBy(desc(overAt))
      .limit(20)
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

  async findByCode(pharmacyId: string, code: string): Promise<PharmacyReservationView | undefined> {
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
    at: Date,
    expiresAt: Date,
  ): Promise<string | undefined> {
    const [row] = await this.database.current
      .update(reservation)
      .set({ state: 'CONFIRMED', confirmedAt: at, expiresAt, confirmedBy: accountId })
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
  async #activeWhere(condition: SQL | undefined): Promise<PharmacyReservationView[]> {
    return this.database.current
      .select({
        id: reservation.id,
        medicine,
        packs: reservationLine.quantity,
        state: stateIn(ACTIVE),
        reservedAt: reservation.createdAt,
      })
      .from(reservation)
      .innerJoin(reservationLine, eq(reservationLine.reservationId, reservation.id))
      .innerJoin(product, eq(product.id, reservationLine.productId))
      .where(and(inArray(reservation.state, ACTIVE), condition))
      .orderBy(asc(reservation.createdAt))
  }
}
