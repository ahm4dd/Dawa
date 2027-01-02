import { Injectable } from '@nestjs/common'

import { RequestReservations } from '@/modules/discovery/index.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type { Owner } from '@/modules/reservation/application/ports/reservation.repository.js'
import type { Reservation } from '@/modules/reservation/domain/aggregates/reservation.js'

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
    const isLocked = await this.#lockRequestOf(reservationId, { patientId })
    return isLocked ? this.reservations.load(reservationId, { patientId }) : undefined
  }

  /** For what a pharmacy does, so it must take part. That is asked first, whatever it does. */
  async atPharmacy(reservationId: string, pharmacyId: string): Promise<Reservation | undefined> {
    const isLocked = await this.#lockRequestOf(reservationId, { pharmacyId })
    if (!(await this.directory.lockActive(pharmacyId))) {
      throw new DomainError('pharmacy-not-active', 'This pharmacy does not take part now')
    }
    return isLocked ? this.reservations.load(reservationId, { pharmacyId }) : undefined
  }

  /** False if there is no such reservation. Then nothing is locked, so it must not be loaded. */
  async #lockRequestOf(reservationId: string, owner: Owner): Promise<boolean> {
    const requestId = await this.reservations.requestOf(reservationId, owner)
    if (!requestId) return false
    await this.requests.lock(requestId)
    return true
  }
}
