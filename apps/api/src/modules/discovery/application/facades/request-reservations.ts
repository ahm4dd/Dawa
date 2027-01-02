import { Injectable } from '@nestjs/common'

import { CatalogueService } from '@/modules/catalogue/index.js'
import { AnswerRepository } from '@/modules/discovery/application/ports/answer.repository.js'
import { RequestReader } from '@/modules/discovery/application/ports/request-reader.js'
import { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import type { Offer } from '@/modules/discovery/application/ports/answer.repository.js'
import type { Request } from '@/modules/discovery/domain/aggregates/request.js'
import type { Member } from '@/shared-kernel/actor.js'

/** What a patient has read and accepted, where it is not what was asked for (FR-RES-003). */
export interface Accepted {
  readonly lineId: string
  readonly medicineId: string
  readonly packs: number
}

export type TakenOffer = Omit<Offer, 'mustAccept'>

/**
 * What the reservation module needs of a request, inside its own transaction. This facade remembers
 * nothing, and never hands out the request itself.
 */
@Injectable()
export class RequestReservations {
  constructor(
    private readonly requests: RequestRepository,
    private readonly answers: AnswerRepository,
    private readonly reader: RequestReader,
    private readonly catalogue: CatalogueService,
    private readonly directory: PharmacyDirectory,
    private readonly live: LiveNews,
    private readonly parameters: Parameters,
  ) {}

  /** Must come before a reservation is changed (SAD §10.5). */
  async lock(requestId: string): Promise<void> {
    await this.requests.load(requestId)
  }

  /**
   * What may this patient reserve here? The caller has to check that nobody holds these medicines,
   * and to call `settle` in the end.
   */
  async takeOffers(
    requestId: string,
    patientId: string,
    pharmacyId: string,
    lineIds: readonly string[],
    accepted: readonly Accepted[],
  ): Promise<TakenOffer[]> {
    // The medicines come first in the order of the locks (SAD §10.5). What was read before the lock
    // of the request is read again below, and the database decides whether they can be reserved.
    const before = await this.answers.offersOf(requestId, pharmacyId, lineIds)
    await this.catalogue.lockOffered([...new Set(before.map(({ productId }) => productId))])
    // For the limit of reservations at the same time, which the caller checks (FR-RES-012).
    await this.requests.lockPatient(patientId)
    const request = await this.requests.load(requestId, patientId)
    if (!request) throw new DomainError('not-found', 'This patient has no such request')
    request.assertHasFreeMedicine()
    const offers = await this.answers.offersOf(requestId, pharmacyId, lineIds)
    // The patient learns only that nothing is offered there, not why. That comes before the opening
    // hours, or "closed" would tell of a pharmacy that has it and was never shown (INV-11).
    if (offers.length < new Set(lineIds).size || !(await this.directory.lockActive(pharmacyId))) {
      throw new DomainError('not-offered', 'This pharmacy has not offered these medicines')
    }
    if (!(await this.directory.isOpen(pharmacyId))) {
      throw new DomainError('pharmacy-closed', 'This pharmacy is closed now')
    }
    return offers.map(({ mustAccept, ...offer }) => {
      // Exactly this medicine and this number: the pharmacy may have changed it a moment ago. That
      // counts also if it now has all that was asked for: the patient has read another number.
      const read = accepted.filter(({ lineId }) => lineId === offer.requestLineId)
      const isAsRead = read.every(
        ({ medicineId, packs }) => medicineId === offer.productId && packs === offer.quantity,
      )
      if (!isAsRead || (mustAccept && read.length === 0)) {
        throw new DomainError(
          'offer-changed',
          'The patient has not accepted this medicine and number',
        )
      }
      return offer
    })
  }

  /**
   * Something was reserved, given back or collected. The state of the request follows from that
   * (FR-REQ-041, FR-REQ-042).
   */
  async settle(requestId: string): Promise<void> {
    const request = await this.#load(requestId)
    request.settle()
    await this.requests.save(request)
  }

  /**
   * The pharmacy failed, so it does not offer these medicines any more (FR-RES-009) and the patient
   * gets time to choose another one (FR-REQ-045).
   */
  async holdFailed(requestId: string, member: Member, lineIds: readonly string[]): Promise<void> {
    // Stored before the answers change: the database looks at the state for them.
    const { state } = await this.#openAgain(requestId)
    const asked = await this.answers.findAsked({ requestId }, member.pharmacyId)
    if (!asked) throw new Error('A pharmacy without a broadcast had a reservation')
    // Over: nobody can choose any more, and the answers stay as they were.
    if (state !== 'OPEN') return
    await this.answers.replace(
      asked,
      member,
      lineIds.map((lineId) => ({ lineId, status: 'UNAVAILABLE' })),
    )
  }

  /** Not the patient's fault, so there is more time, counted from when it happened (FR-REQ-045). */
  async openAgain(requestId: string, since?: Date): Promise<void> {
    await this.#openAgain(requestId, since)
  }

  /** The requests that a patient sees, or the next older ones after `before` (FR-ACC-020). */
  async shownTo(patientId: string, before?: string): Promise<string[]> {
    const { historyDays: days } = await this.parameters.current()
    return this.reader.shownTo(patientId, { days, before })
  }

  /** Whoever has a request there sees this pharmacy as it is now. */
  async tellWhoAsks(pharmacyId: string, others: readonly string[] = []): Promise<void> {
    const patients = new Set([...(await this.reader.patientsAskingAt(pharmacyId)), ...others])
    await this.live.publish([...patients].map((patientId) => `patient:${patientId}` as const))
  }

  async #openAgain(requestId: string, since?: Date): Promise<Request> {
    const request = await this.#load(requestId)
    // It extends the request's own time, so it takes the values that the request began with.
    const limits = await this.parameters.at(request.paramVersion)
    request.openAgain(limits.afterFailedHoldMinutes, limits.reopenings, since)
    await this.requests.save(request)
    return request
  }

  /** Loads it with its reservations as they are now. */
  async #load(requestId: string): Promise<Request> {
    const request = await this.requests.load(requestId)
    if (!request) throw new Error('A reservation without a request')
    return request
  }
}
