import { Injectable } from '@nestjs/common'

import { Recalls } from '@/modules/catalogue/index.js'
import { RequestReservations } from '@/modules/discovery/index.js'
import { PickupAttempts } from '@/modules/reservation/application/commands/pickup-attempts.js'
import { ReservationLock } from '@/modules/reservation/application/commands/reservation-lock.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { codeUnknown } from '@/modules/reservation/domain/aggregates/reservation.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  RecallInForce,
  Reservation,
} from '@/modules/reservation/domain/aggregates/reservation.js'
import type { Member } from '@/shared-kernel/actor.js'

/** What ends at the counter ends with the code of the patient, so it works exactly once (INV-15). */
@Injectable()
export class Counter {
  constructor(
    private readonly lock: ReservationLock,
    private readonly reservations: ReservationRepository,
    private readonly requests: RequestReservations,
    private readonly recalls: Recalls,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
    private readonly attempts: PickupAttempts,
  ) {}

  async end(
    member: Member,
    reservationId: string,
    typed: string,
    step: (reservation: Reservation, code: string, inForce: readonly RecallInForce[]) => void,
  ): Promise<void> {
    await this.attempts.check(member, typed, async (code) =>
      this.transactions.run(async () => {
        const medicineIds = await this.reservations.medicinesOf(reservationId, member)
        // The medicines come before the request and the reservation (SAD §10.5).
        const inForce = await this.recalls.holdStill(medicineIds)
        const reservation = await this.lock.atPharmacy(reservationId, member.pharmacyId)
        if (!reservation) throw codeUnknown()
        step(reservation, code, inForce)
        await this.reservations.save(reservation)
        await this.requests.settle(reservation.requestId)
        await this.live.publish([
          `patient:${reservation.patientId}`,
          `pharmacy:${member.pharmacyId}`,
        ])
      }),
    )
  }
}
