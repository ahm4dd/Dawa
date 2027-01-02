import { Injectable } from '@nestjs/common'

import { RequestReservations } from '@/modules/discovery/index.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { LiveNews } from '@/shared-kernel/live-news.js'

import type { OpenReservations } from '@/modules/pharmacy/index.js'
import type { Reservation } from '@/modules/reservation/domain/aggregates/reservation.js'

/** What the pharmacy module needs of reservations, inside its own transaction. */
@Injectable()
export class PharmacyReservations implements OpenReservations {
  constructor(
    private readonly reservations: ReservationRepository,
    private readonly requests: RequestReservations,
    private readonly live: LiveNews,
  ) {}

  /**
   * The pharmacy does not take part any more (INV-21). Not with `ReservationLock`: that would lock
   * the pharmacy before the next request, against the lock order (SAD §10.5), and refuse one whose
   * licence is over already.
   */
  async endAt(pharmacyId: string): Promise<number> {
    const patients: string[] = []
    const open = await this.reservations.listOpenAt(pharmacyId)
    for (const [requestId, ofRequest] of Map.groupBy(open, (each) => each.requestId)) {
      await this.requests.lock(requestId)
      const stopped: Reservation[] = []
      // One whose time was over has failed then, and not only now.
      const failures: Date[] = []
      for (const { id } of ofRequest) {
        const reservation = await this.reservations.load(id, { pharmacyId })
        // Otherwise it was cancelled or collected just before the lock, and its request is done
        // with it.
        if (!reservation?.stop()) continue
        const { endedAt, isFailureOfPharmacy } = reservation
        if (endedAt && isFailureOfPharmacy) failures.push(endedAt)
        await this.reservations.save(reservation)
        stopped.push(reservation)
      }
      // One pharmacy has failed, so the patient uses up one reopening and not one for each. If only
      // the patient had failed to come, there is nothing to make good.
      if (failures.length > 0) {
        const last = Math.max(...failures.map((each) => each.getTime()))
        await this.requests.openAgain(requestId, new Date(last))
      } else if (stopped.length > 0) {
        await this.requests.settle(requestId)
      }
      patients.push(...stopped.map(({ patientId }) => patientId))
    }
    await this.live.publish(
      [...new Set(patients)].map((patientId) => `patient:${patientId}` as const),
    )
    await this.requests.tellWhoAsks(pharmacyId)
    return patients.length
  }

  async tellPatients(pharmacyId: string): Promise<void> {
    // Whoever has closed the request can still be on the way there.
    const waiting = await this.reservations.listOpenAt(pharmacyId)
    await this.requests.tellWhoAsks(
      pharmacyId,
      waiting.map(({ patientId }) => patientId),
    )
  }
}
