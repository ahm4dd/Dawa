import { Injectable } from '@nestjs/common'

import { RequestReservations } from '@/modules/discovery/index.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type { Owner } from '@/modules/reservation/application/ports/reservation.repository.js'
import type { Reservation } from '@/modules/reservation/domain/reservation.js'

/**
 * Loads one reservation in the only right order: its request, then the pharmacy, then the
 * reservation. Otherwise two people would wait for each other for ever (SAD §10.5).
 */
@Injectable()
export class ReservationLock {
  constructor(
    private readonly reservations: ReservationRepository,
    private readonly requests: RequestReservations,
    private readonly directory: PharmacyDirectory,
  ) {}

  async ofPatient(reservationId: string, patientId: string): Promise<Reservation | undefined> {
    await this.#lockRequestOf(reservationId, { patientId })
    return this.reservations.load(reservationId, { patientId })
  }

  /** For what a pharmacy does, so it must take part. That is asked first, whatever it does. */
  async atPharmacy(reservationId: string, pharmacyId: string): Promise<Reservation | undefined> {
    await this.#lockRequestOf(reservationId, { pharmacyId })
    if (!(await this.directory.lockActive(pharmacyId))) {
      throw new DomainError('pharmacy-not-active', 'This pharmacy does not take part now')
    }
    return this.reservations.load(reservationId, { pharmacyId })
  }

  async #lockRequestOf(reservationId: string, owner: Owner): Promise<void> {
    const requestId = await this.reservations.requestOf(reservationId, owner)
    if (requestId) await this.requests.lock(requestId)
  }
}
