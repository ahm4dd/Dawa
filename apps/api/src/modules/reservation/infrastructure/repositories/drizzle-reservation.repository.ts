import { Database } from '@dawa/database'
import { reservation, reservationLine } from '@dawa/database/reservation'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'

import { Reservation } from '@/modules/reservation/domain/aggregates/reservation.js'

import type {
  NewReservation,
  Owner,
  ReservationRepository,
} from '@/modules/reservation/application/ports/reservation.repository.js'
import type { Step } from '@/modules/reservation/domain/aggregates/reservation.js'
import type { SQL } from 'drizzle-orm'

const ACTIVE = ['PENDING_CONFIRMATION', 'CONFIRMED'] as const

const ENDS_AT = sql`reservation.ends_at("reservation")`

const ownedBy = (owner: Owner): SQL =>
  'patientId' in owner
    ? eq(reservation.patientId, owner.patientId)
    : eq(reservation.pharmacyId, owner.pharmacyId)

/** The package writes only into lists that it may change. */
const collected = ({ checkedRecalls, keptBack, ...to }: Extract<Step, { state: 'COLLECTED' }>) => ({
  ...to,
  checkedRecalls: [...checkedRecalls],
  keptBack: [...keptBack],
})

@Injectable()
export class DrizzleReservationRepository implements ReservationRepository {
  constructor(private readonly database: Database) {}

  async create({ offers, ...input }: NewReservation): Promise<string | undefined> {
    const db = this.database.inTransaction
    const [row] = await db
      .insert(reservation)
      .values(input)
      .onConflictDoNothing()
      .returning({ id: reservation.id })
    if (!row) return undefined
    await db
      .insert(reservationLine)
      .values(
        offers.map((offer) => ({ ...offer, reservationId: row.id, requestId: input.requestId })),
      )
    return row.id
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

  async countActive(patientId: string): Promise<number> {
    return this.database.inTransaction.$count(
      reservation,
      and(
        eq(reservation.patientId, patientId),
        inArray(reservation.state, ACTIVE),
        sql`${ENDS_AT} > now()`,
      ),
    )
  }

  async requestOf(reservationId: string, owner: Owner): Promise<string | undefined> {
    const [row] = await this.database.current
      .select({ requestId: reservation.requestId })
      .from(reservation)
      .where(and(eq(reservation.id, reservationId), ownedBy(owner)))
    return row?.requestId
  }

  async medicinesOf(reservationId: string, owner: Owner): Promise<string[]> {
    const rows = await this.database.current
      .select({ medicineId: reservationLine.productId })
      .from(reservationLine)
      .innerJoin(reservation, eq(reservation.id, reservationLine.reservationId))
      .where(and(eq(reservation.id, reservationId), ownedBy(owner)))
    return rows.map(({ medicineId }) => medicineId)
  }

  async load(reservationId: string, owner: Owner): Promise<Reservation | undefined> {
    const db = this.database.inTransaction
    const [stored] = await db
      .select({
        id: reservation.id,
        requestId: reservation.requestId,
        patientId: reservation.patientId,
        pharmacyId: reservation.pharmacyId,
        state: reservation.state,
        pickupCode: reservation.pickupCode,
      })
      .from(reservation)
      .where(and(eq(reservation.id, reservationId), ownedBy(owner)))
      .for('update')
    if (!stored) return undefined
    const lines = await db
      .select({
        id: reservationLine.requestLineId,
        medicineId: reservationLine.productId,
        // In a statement after the lock, or it could be the time before the wait.
        at: sql<Date>`clock_timestamp()`.mapWith(reservation.createdAt),
        endsAt: sql<Date | null>`${ENDS_AT}`.mapWith(reservation.expiresAt),
        isOver: sql<boolean>`coalesce(${ENDS_AT} <= now(), false)`,
      })
      .from(reservationLine)
      .innerJoin(reservation, eq(reservation.id, reservationLine.reservationId))
      .where(eq(reservationLine.reservationId, reservationId))
    const [first] = lines
    if (!first) throw new Error('A reservation without a medicine')
    const held = {
      lineIds: lines.map(({ id }) => id),
      medicineIds: lines.map(({ medicineId }) => medicineId),
    }
    return new Reservation({ ...stored, ...held }, first)
  }

  async save(changed: Reservation): Promise<void> {
    const { changes } = changed
    if (!changes) return
    const { to } = changes
    const { keptBack, ...columns } =
      to.state === 'COLLECTED' ? collected(to) : { ...to, keptBack: [] }
    // Before the state, because its trigger looks at the lines.
    if (keptBack.length > 0) {
      await this.database.inTransaction
        .update(reservationLine)
        .set({ isKeptBack: true })
        .where(
          and(
            eq(reservationLine.reservationId, changed.id),
            inArray(reservationLine.productId, keptBack),
          ),
        )
    }
    const saved = await this.database.inTransaction
      .update(reservation)
      .set(columns)
      .where(and(eq(reservation.id, changed.id), eq(reservation.state, changes.from)))
      .returning({ id: reservation.id })
    if (saved.length === 0) throw new Error('This reservation was changed without its lock')
    changed.markStored()
  }

  async listOpenAt(
    pharmacyId: string,
  ): Promise<{ id: string; requestId: string; patientId: string }[]> {
    return this.database.current
      .select({
        id: reservation.id,
        requestId: reservation.requestId,
        patientId: reservation.patientId,
      })
      .from(reservation)
      .where(and(eq(reservation.pharmacyId, pharmacyId), inArray(reservation.state, ACTIVE)))
      .orderBy(asc(reservation.requestId))
  }
}
