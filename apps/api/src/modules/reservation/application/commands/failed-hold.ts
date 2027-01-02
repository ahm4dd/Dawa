import { Injectable } from '@nestjs/common'

import { RequestReservations } from '@/modules/discovery/index.js'
import { ReservationLock } from '@/modules/reservation/application/commands/reservation-lock.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { notWaiting } from '@/modules/reservation/domain/aggregates/reservation.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { Reservation } from '@/modules/reservation/domain/aggregates/reservation.js'
import type { Member } from '@/shared-kernel/actor.js'

/**
 * The pharmacy cannot hold it, before or after it was set aside. So it no longer offers it either
 * (FR-RES-009), and the patient gets time to choose another one (FR-REQ-045).
 */
@Injectable()
export class FailedHold {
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
    step: (reservation: Reservation) => void,
  ): Promise<void> {
    await this.transactions.run(async () => {
      const reservation = await this.lock.atPharmacy(reservationId, member.pharmacyId)
      if (!reservation) throw notWaiting()
      step(reservation)
      await this.reservations.save(reservation)
      await this.requests.holdFailed(reservation.requestId, member, reservation.lineIds)
      await this.live.publish([`patient:${reservation.patientId}`, `pharmacy:${member.pharmacyId}`])
    })
  }
}
