import { Injectable } from '@nestjs/common'

import { RequestReservations } from '@/modules/discovery/index.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { OverdueRow } from '@/modules/reservation/application/ports/reservation-reader.js'

/**
 * Called by the clock (FR-RES-010, FR-RES-015). One reservation in one transaction: a second one
 * would lock another request after a reservation, against the lock order (SAD §10.5).
 */
@Injectable()
export class EndOverdueReservationHandler {
  constructor(
    private readonly reservations: ReservationRepository,
    private readonly requests: RequestReservations,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
    private readonly acting: ActingAs,
  ) {}

  async execute({ id, requestId, pharmacyId }: OverdueRow): Promise<void> {
    await this.acting.asSystem(async () =>
      this.transactions.run(async () => {
        await this.requests.lock(requestId)
        const reservation = await this.reservations.load(id, { pharmacyId })
        // Somebody else was faster, for example another server.
        if (!reservation?.endIfOver()) return
        const { endedAt, isFailureOfPharmacy, patientId } = reservation
        await this.reservations.save(reservation)
        // The offer stays: whoever did not react in time may still have the medicine.
        await (isFailureOfPharmacy
          ? this.requests.openAgain(requestId, endedAt)
          : this.requests.settle(requestId))
        await this.live.publish([`patient:${patientId}`, `pharmacy:${pharmacyId}`])
      }),
    )
  }
}
