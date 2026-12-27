import { Injectable } from '@nestjs/common'

import { RequestReservations } from '@/modules/discovery/index.js'
import { ReservationLock } from '@/modules/reservation/application/commands/reservation-lock.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { codeUnknown } from '@/modules/reservation/domain/aggregates/reservation.js'
import { readPickupCode } from '@/modules/reservation/domain/value-objects/pickup-code.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { Reservation } from '@/modules/reservation/domain/aggregates/reservation.js'
import type { Member } from '@/shared-kernel/actor.js'

/** What ends at the counter ends with the code of the patient, so it works exactly once (INV-15). */
@Injectable()
export class Counter {
  constructor(
    private readonly lock: ReservationLock,
    private readonly reservations: ReservationRepository,
    private readonly requests: RequestReservations,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  async end(
    member: Member,
    reservationId: string,
    typed: string,
    step: (reservation: Reservation, code: string) => void,
  ): Promise<void> {
    // Before any lock: this can never be a code.
    const code = readPickupCode(typed)
    if (!code) throw codeUnknown()
    await this.transactions.run(async () => {
      const reservation = await this.lock.atPharmacy(reservationId, member.pharmacyId)
      if (!reservation) throw codeUnknown()
      step(reservation, code)
      await this.reservations.save(reservation)
      await this.requests.settle(reservation.requestId)
      await this.live.publish([`patient:${reservation.patientId}`, `pharmacy:${member.pharmacyId}`])
    })
  }
}
