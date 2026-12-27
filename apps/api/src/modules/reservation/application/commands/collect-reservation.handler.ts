import { Injectable } from '@nestjs/common'

import { RequestReservations } from '@/modules/discovery/index.js'
import { ReservationLock } from '@/modules/reservation/application/commands/reservation-lock.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { codeUnknown } from '@/modules/reservation/domain/aggregates/reservation.js'
import { readPickupCode } from '@/modules/reservation/domain/value-objects/pickup-code.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { Member } from '@/shared-kernel/actor.js'

/** The patient has the medicine. The code is needed again, so it works exactly once. */
@Injectable()
export class CollectReservationHandler {
  constructor(
    private readonly lock: ReservationLock,
    private readonly reservations: ReservationRepository,
    private readonly requests: RequestReservations,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  async execute(member: Member, reservationId: string, typed: string): Promise<void> {
    // Before any lock: this can never be a code.
    const code = readPickupCode(typed)
    if (!code) throw codeUnknown()
    await this.transactions.run(async () => {
      const reservation = await this.lock.atPharmacy(reservationId, member.pharmacyId)
      if (!reservation) throw codeUnknown()
      reservation.collect(member.accountId, code)
      await this.reservations.save(reservation)
      await this.requests.settle(reservation.requestId)
      await this.live.publish([`patient:${reservation.patientId}`, `pharmacy:${member.pharmacyId}`])
    })
  }
}
