import { randomInt } from 'node:crypto'

import { Injectable } from '@nestjs/common'

import { RequestReservations } from '@/modules/discovery/index.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { ReservationViews } from '@/modules/reservation/application/queries/reservation-views.js'
import { createPickupCode, readPickupCode } from '@/modules/reservation/domain/pickup-code.js'
import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { OpenReservations } from '@/modules/pharmacy/index.js'
import type {
  DeclineReason,
  NewReservation,
  Owner,
} from '@/modules/reservation/application/ports/reservation.repository.js'
import type { PharmacyReservationView } from '@/modules/reservation/application/queries/reservation-views.js'
import type { Member } from '@/shared-kernel/actor.js'

const CODE_ATTEMPTS = 5

/**
 * Whoever changes a reservation locks in this order, or two people would wait for each other for ever
 * (SAD §10.5): its request, then the pharmacy, then the reservation.
 */
@Injectable()
export class ReservationService implements OpenReservations {
  constructor(
    private readonly reservations: ReservationRepository,
    private readonly views: ReservationViews,
    private readonly requests: RequestReservations,
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
    private readonly parameters: Parameters,
  ) {}

  /** The patient reserves some or all of what one pharmacy has offered (FR-RES-001). */
  async reserve(
    patientId: string,
    requestId: string,
    pharmacyId: string,
    lineIds: readonly string[],
  ): Promise<string> {
    return this.transactions.run(async () => {
      const offers = await this.requests.takeOffers(requestId, patientId, pharmacyId, lineIds)
      // After the lock of the request, so nobody can reserve one of them in between.
      if (await this.reservations.isAnyHeld(lineIds)) {
        throw new DomainError('already-reserved', 'One of these medicines is already reserved')
      }
      const { confirmMinutes, version } = await this.parameters.current()
      const id = await this.#createWithFreeCode({
        requestId,
        patientId,
        pharmacyId,
        confirmBy: minutesAfter(new Date(), confirmMinutes),
        paramVersion: version,
      })
      await this.reservations.addLines(id, requestId, offers)
      await this.requests.settle(requestId)
      await this.#tell(patientId, pharmacyId)
      return id
    })
  }

  /** The patient does not want it any more (FR-RES-017). */
  async cancel(patientId: string, reservationId: string): Promise<void> {
    await this.transactions.run(async () => {
      const requestId = await this.#lockRequestOf(reservationId, { patientId })
      if (!requestId) throw new DomainError('not-found', 'This patient has no such reservation')
      const pharmacyId = await this.reservations.cancel(patientId, reservationId, new Date())
      if (!pharmacyId) throw new DomainError('wrong-state', 'This reservation has already ended')
      await this.requests.settle(requestId)
      await this.#tell(patientId, pharmacyId)
    })
  }

  /** The pharmacy cannot hold it, so it no longer offers it either (FR-RES-007, FR-RES-009). */
  async decline(member: Member, reservationId: string, reason: DeclineReason): Promise<void> {
    const { pharmacyId } = member
    await this.transactions.run(async () => {
      const requestId = await this.#lockAt(pharmacyId, reservationId)
      const patientId =
        requestId && (await this.reservations.decline(member, reservationId, reason, new Date()))
      if (!patientId) throw new DomainError('wrong-state', 'This reservation is not waiting')
      const lineIds = await this.reservations.linesOf(reservationId)
      await this.requests.holdFailed(requestId, member, lineIds)
      await this.#tell(patientId, pharmacyId)
    })
  }

  /** The pharmacy has put the medicine aside. */
  async confirm(member: Member, reservationId: string): Promise<void> {
    const { pharmacyId } = member
    await this.transactions.run(async () => {
      const requestId = await this.#lockAt(pharmacyId, reservationId)
      const now = new Date()
      // Holding begins now, so it takes the time in force now (INV-06).
      const { holdMinutes, version: paramVersion } = await this.parameters.current()
      const expiresAt = minutesAfter(now, holdMinutes)
      const patientId =
        requestId &&
        (await this.reservations.confirm(member, reservationId, {
          at: now,
          expiresAt,
          paramVersion,
        }))
      if (!patientId) throw new DomainError('wrong-state', 'This reservation is not waiting')
      await this.#tell(patientId, pharmacyId)
    })
  }

  /** Finds the reservation that belongs to a code. The same answer for every kind of wrong code. */
  async lookUp(pharmacyId: string, typed: string): Promise<PharmacyReservationView> {
    const code = readPickupCode(typed)
    const found = code && (await this.reservations.findByCode(pharmacyId, code))
    const [view] = found ? await this.views.withMedicines([found]) : []
    if (!view) throw new DomainError('code-unknown', 'No confirmed reservation has this code here')
    return view
  }

  /** The patient has the medicine. The code is needed again, so it works exactly once. */
  async collect(member: Member, reservationId: string, typed: string): Promise<void> {
    const { pharmacyId } = member
    await this.transactions.run(async () => {
      const code = readPickupCode(typed)
      const requestId = code && (await this.#lockAt(pharmacyId, reservationId))
      const patientId =
        requestId && (await this.reservations.collect(member, reservationId, code, new Date()))
      if (!patientId) throw new DomainError('code-unknown', 'This code cannot be used here')
      await this.requests.settle(requestId)
      await this.#tell(patientId, pharmacyId)
    })
  }

  /** The pharmacy does not take part any more (INV-21). Inside the transaction that decides that. */
  async endAt(pharmacyId: string): Promise<number> {
    const patients: string[] = []
    const open = await this.reservations.listOpenAt(pharmacyId)
    for (const [requestId, ofRequest] of Map.groupBy(open, (each) => each.requestId)) {
      await this.requests.lock(requestId)
      const stopped: string[] = []
      for (const { id } of ofRequest) {
        const patientId = await this.reservations.stop(id, new Date())
        // Otherwise it was cancelled or collected just before the lock, and its request is done
        // with it.
        if (patientId) stopped.push(patientId)
      }
      // One pharmacy has failed, so the patient uses up one reopening and not one for each.
      if (stopped.length > 0) await this.requests.openAgain(requestId)
      patients.push(...stopped)
    }
    await this.live.publish(
      [...new Set(patients)].map((patientId) => `patient:${patientId}` as const),
    )
    await this.requests.tellWhoAsks(pharmacyId)
    return patients.length
  }

  async tellPatients(pharmacyId: string): Promise<void> {
    await this.requests.tellWhoAsks(pharmacyId)
  }

  /** For what a pharmacy does. Undefined if it has no such reservation. */
  async #lockAt(pharmacyId: string, reservationId: string): Promise<string | undefined> {
    const requestId = await this.#lockRequestOf(reservationId, { pharmacyId })
    if (!(await this.directory.lockActive(pharmacyId))) {
      throw new DomainError('pharmacy-not-active', 'This pharmacy does not take part now')
    }
    return requestId
  }

  /** The request comes first in the lock order, although we start from its reservation. */
  async #lockRequestOf(reservationId: string, owner: Owner): Promise<string | undefined> {
    const requestId = await this.reservations.requestOf(reservationId, owner)
    if (requestId) await this.requests.lock(requestId)
    return requestId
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

  async #tell(patientId: string, pharmacyId: string): Promise<void> {
    await this.live.publish([`patient:${patientId}`, `pharmacy:${pharmacyId}`])
  }
}
