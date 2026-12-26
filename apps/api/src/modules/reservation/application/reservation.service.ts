import { randomInt } from 'node:crypto'

import { Injectable } from '@nestjs/common'

import { LiveService } from '@/app/live/live.service.js'
import { RequestService } from '@/modules/discovery/index.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { ReservationRepository } from '@/modules/reservation/application/reservation.repository.js'
import { createPickupCode, readPickupCode } from '@/modules/reservation/domain/pickup-code.js'
import { DEADLINES, minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { OpenCard, OpenReservations } from '@/modules/pharmacy/index.js'
import type {
  DeclineReason,
  NewReservation,
  Owner,
  PatientEndedView,
  PatientReservationView,
  PharmacyEndedView,
  PharmacyReservationView,
} from '@/modules/reservation/application/reservation.repository.js'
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
    private readonly requests: RequestService,
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
  ) {}

  /** The patient reserves what one pharmacy has offered. */
  async reserve(patientId: string, requestId: string, pharmacyId: string): Promise<string> {
    return this.transactions.run(async () => {
      const offers = await this.requests.takeOffers(requestId, patientId, pharmacyId)
      const confirmBy = minutesAfter(new Date(), DEADLINES.confirm)
      const id = await this.#createWithFreeCode({ requestId, patientId, pharmacyId, confirmBy })
      await this.reservations.addLines(id, requestId, offers)
      await this.#tell(patientId, pharmacyId)
      return id
    })
  }

  async listForPatient(patientId: string): Promise<PatientReservationView<OpenCard>[]> {
    const views = await this.reservations.listForPatient(patientId)
    const openings = await this.directory.openings(views.map(({ pharmacy }) => pharmacy.id))
    return views.map((view) => ({
      ...view,
      pharmacy: { ...view.pharmacy, openings: openings.get(view.pharmacy.id) ?? [] },
    }))
  }

  async listForPharmacy(pharmacyId: string): Promise<PharmacyReservationView[]> {
    return this.reservations.listActiveForPharmacy(pharmacyId)
  }

  async listEndedForPatient(patientId: string): Promise<PatientEndedView[]> {
    return this.reservations.listEndedForPatient(patientId)
  }

  async listEndedForPharmacy(pharmacyId: string): Promise<PharmacyEndedView[]> {
    return this.reservations.listEndedForPharmacy(pharmacyId)
  }

  /** The patient does not want it any more (FR-RES-017). */
  async cancel(patientId: string, reservationId: string): Promise<void> {
    await this.transactions.run(async () => {
      const requestId = await this.#lockRequestOf(reservationId, { patientId })
      if (!requestId) throw new DomainError('not-found', 'This patient has no such reservation')
      const pharmacyId = await this.reservations.cancel(patientId, reservationId, new Date())
      if (!pharmacyId) throw new DomainError('wrong-state', 'This reservation has already ended')
      await this.requests.release(requestId)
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
      await this.requests.holdFailed(requestId, member)
      await this.#tell(patientId, pharmacyId)
    })
  }

  /** The pharmacy has put the medicine aside. */
  async confirm(member: Member, reservationId: string): Promise<void> {
    const { pharmacyId } = member
    await this.transactions.run(async () => {
      const requestId = await this.#lockAt(pharmacyId, reservationId)
      const now = new Date()
      const expiresAt = minutesAfter(now, DEADLINES.hold)
      const patientId =
        requestId && (await this.reservations.confirm(member, reservationId, now, expiresAt))
      if (!patientId) throw new DomainError('wrong-state', 'This reservation is not waiting')
      await this.#tell(patientId, pharmacyId)
    })
  }

  /** Finds the reservation that belongs to a code. The same answer for every kind of wrong code. */
  async lookUp(pharmacyId: string, typed: string): Promise<PharmacyReservationView> {
    const code = readPickupCode(typed)
    const found = code && (await this.reservations.findByCode(pharmacyId, code))
    if (!found) throw new DomainError('code-unknown', 'No confirmed reservation has this code here')
    return found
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
      await this.requests.finish(requestId)
      await this.#tell(patientId, pharmacyId)
    })
  }

  /** The pharmacy does not take part any more (INV-21). Inside the transaction that decides that. */
  async endAt(pharmacyId: string): Promise<number> {
    const patients: string[] = []
    for (const { id, requestId } of await this.reservations.listOpenAt(pharmacyId)) {
      await this.requests.lock(requestId)
      const patientId = await this.reservations.stop(id, new Date())
      // It was cancelled or collected just before the lock, and then its request is done with it.
      if (!patientId) continue
      await this.requests.openAgain(requestId)
      patients.push(patientId)
    }
    await this.live.publish(patients.map((patientId) => `patient:${patientId}` as const))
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
