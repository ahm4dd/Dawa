import { randomInt } from 'node:crypto'

import { Injectable } from '@nestjs/common'

import { RequestReservations } from '@/modules/discovery/index.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { createPickupCode } from '@/modules/reservation/domain/value-objects/pickup-code.js'
import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Jobs } from '@/shared-kernel/jobs.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { RESERVATION_MADE } from './reservation-made.job.js'

import type { Accepted } from '@/modules/discovery/index.js'
import type { NewReservation } from '@/modules/reservation/application/ports/reservation.repository.js'

const CODE_ATTEMPTS = 5

/** The patient reserves some or all of what one pharmacy has offered (FR-RES-001). */
@Injectable()
export class ReserveHandler {
  constructor(
    private readonly reservations: ReservationRepository,
    private readonly requests: RequestReservations,
    private readonly parameters: Parameters,
    private readonly time: Time,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
    private readonly jobs: Jobs,
  ) {}

  async execute(
    patientId: string,
    requestId: string,
    pharmacyId: string,
    lineIds: readonly string[],
    accepted: readonly Accepted[] = [],
  ): Promise<string> {
    return this.transactions.run(async () => {
      const offers = await this.requests.takeOffers(
        requestId,
        patientId,
        pharmacyId,
        lineIds,
        accepted,
      )
      // After the lock of the request, so nobody can reserve one of them in between.
      if (await this.reservations.isAnyHeld(lineIds)) {
        throw new DomainError('already-reserved', 'One of these medicines is already reserved')
      }
      const { activeReservations, confirmMinutes, version } = await this.parameters.current()
      // `takeOffers` has locked the patient, so no second reservation is made in between.
      if ((await this.reservations.countActive(patientId)) >= activeReservations) {
        throw new DomainError('too-many-reserved', 'This patient has enough reservations')
      }
      const id = await this.#createWithFreeCode({
        requestId,
        patientId,
        pharmacyId,
        confirmBy: minutesAfter(await this.time.now(), confirmMinutes),
        paramVersion: version,
        offers,
      })
      await this.requests.settle(requestId)
      await this.jobs.add(RESERVATION_MADE, { reservationId: id, pharmacyId })
      await this.live.publish([`patient:${patientId}`, `pharmacy:${pharmacyId}`])
      return id
    })
  }

  async #createWithFreeCode(input: Omit<NewReservation, 'pickupCode'>): Promise<string> {
    for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt += 1) {
      const id = await this.reservations.create({
        ...input,
        pickupCode: createPickupCode(randomInt),
      })
      if (id) return id
    }
    throw new Error('No free pickup code found')
  }
}
