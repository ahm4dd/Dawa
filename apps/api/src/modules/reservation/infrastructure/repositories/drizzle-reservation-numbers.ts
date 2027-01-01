import { Database } from '@dawa/database'
import { reservation } from '@dawa/database/reservation'
import { Injectable } from '@nestjs/common'
import { and, eq, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm'

import { ReservationNumbersReader } from '@/modules/reservation/application/ports/reservation-numbers-reader.js'

import type { ReservationPeriods } from '@/modules/reservation/application/ports/reservation-numbers-reader.js'
import type { SQL } from 'drizzle-orm'

const { state, endedBy, confirmedAt, createdAt } = reservation
const cancelledThere = eq(state, 'CANCELLED_BY_PHARMACY')

@Injectable()
export class DrizzleReservationNumbers implements ReservationNumbersReader {
  constructor(private readonly database: Database) {}

  async of(pharmacyId: string): Promise<ReservationPeriods> {
    const [row] = await this.database.current
      .select({ week: numbers(lastDays(7)), month: numbers(lastDays(30)) })
      .from(reservation)
      .where(and(eq(reservation.pharmacyId, pharmacyId), lastDays(30)))
    if (!row) throw new Error('Counting gave no row')
    return row
  }
}

const count = (...which: (SQL | undefined)[]) =>
  sql<number>`count(*) FILTER (WHERE ${and(...which)})::int`

const numbers = (since: SQL) => ({
  made: count(since),
  setAside: count(since, isNotNull(confirmedAt)),
  waiting: count(since, eq(state, 'PENDING_CONFIRMATION')),
  held: count(since, eq(state, 'CONFIRMED')),
  collected: count(since, eq(state, 'COLLECTED')),
  declined: count(since, eq(state, 'DECLINED')),
  lapsed: count(since, eq(state, 'LAPSED')),
  // Nobody stands in those that ended because the pharmacy was stopped (BR-02).
  calledOff: count(since, cancelledThere, isNotNull(endedBy)),
  otherwise: count(
    since,
    or(
      inArray(state, ['EXPIRED', 'NOT_DISPENSED', 'CANCELLED_BY_PATIENT']),
      and(cancelledThere, isNull(endedBy)),
    ),
  ),
})

const lastDays = (days: number): SQL =>
  sql`${createdAt} >= now() - make_interval(hours => ${days * 24})`
