import { Database, pharmacy, product, reservation, reservationLine } from '@dawa/database'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'

import type { Offer } from '@/modules/discovery/index.js'
import type {
  NewReservation,
  PatientReservationView,
  PharmacyReservationView,
  ReservationRepository,
} from '@/modules/reservation/application/reservation.repository.js'
import type { SQL } from 'drizzle-orm'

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
        pharmacy: { id: pharmacy.id, number: pharmacy.number },
        state: reservation.state,
        pickupCode: reservation.pickupCode,
      })
      .from(reservation)
      .innerJoin(pharmacy, eq(pharmacy.id, reservation.pharmacyId))
      .where(eq(reservation.patientId, patientId))
      .orderBy(desc(reservation.createdAt))
      .limit(20)
  }

  async listActiveForPharmacy(pharmacyId: string): Promise<PharmacyReservationView[]> {
    return this.#activeWhere(eq(reservation.pharmacyId, pharmacyId))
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
    pharmacyId: string,
    reservationId: string,
    at: Date,
    expiresAt: Date,
  ): Promise<string | undefined> {
    const [row] = await this.database.current
      .update(reservation)
      .set({ state: 'CONFIRMED', confirmedAt: at, expiresAt })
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
    pharmacyId: string,
    reservationId: string,
    code: string,
    at: Date,
  ): Promise<string | undefined> {
    const [row] = await this.database.current
      .update(reservation)
      .set({ state: 'COLLECTED', collectedAt: at })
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

  // Never select the patient or the pickup code here (INV-03).
  async #activeWhere(condition: SQL | undefined): Promise<PharmacyReservationView[]> {
    const rows = await this.database.current
      .select({
        id: reservation.id,
        medicine: {
          id: product.id,
          name: product.name,
          strength: product.strength,
          form: product.form,
        },
        packs: reservationLine.quantity,
        state: reservation.state,
        reservedAt: reservation.createdAt,
      })
      .from(reservation)
      .innerJoin(reservationLine, eq(reservationLine.reservationId, reservation.id))
      .innerJoin(product, eq(product.id, reservationLine.productId))
      .where(and(inArray(reservation.state, ['PENDING_CONFIRMATION', 'CONFIRMED']), condition))
      .orderBy(asc(reservation.createdAt))
    return rows.flatMap(({ state, ...row }) => (state === 'COLLECTED' ? [] : [{ ...row, state }]))
  }
}
