import { Injectable } from '@nestjs/common'

import { RequestReservations } from '@/modules/discovery/index.js'
import { ReservationLock } from '@/modules/reservation/application/commands/reservation-lock.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

/** The patient does not want it any more (FR-RES-017). */
@Injectable()
export class CancelReservationHandler {
  constructor(
    private readonly lock: ReservationLock,
    private readonly reservations: ReservationRepository,
    private readonly requests: RequestReservations,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  async execute(patientId: string, reservationId: string): Promise<void> {
    await this.transactions.run(async () => {
      const reservation = await this.lock.ofPatient(reservationId, patientId)
      if (!reservation) {
        throw new DomainError('not-found', 'This patient has no such reservation')
      }
      reservation.cancel()
      await this.reservations.save(reservation)
      await this.requests.settle(reservation.requestId)
      await this.live.publish([`patient:${patientId}`, `pharmacy:${reservation.pharmacyId}`])
    })
  }
}
