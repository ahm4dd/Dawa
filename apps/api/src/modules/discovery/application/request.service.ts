import { randomInt } from 'node:crypto'

import { Injectable } from '@nestjs/common'

import { ActingContext } from '@/app/audit/acting.js'
import { LiveService } from '@/app/live/live.service.js'
import { CatalogueService } from '@/modules/catalogue/index.js'
import { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'
import {
  assertAcceptsAnswers,
  assertAnswerCanChange,
  assertAnswersAll,
  assertCanBeAsked,
  assertHasFreeMedicine,
} from '@/modules/discovery/domain/request.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { createReadableCode } from '@/shared-kernel/readable-code.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  GivenAnswer,
  NewRequest,
  Offer,
} from '@/modules/discovery/application/ports/request.repository.js'
import type { RequestState, WantedMedicine } from '@/modules/discovery/domain/request.js'
import type { Member } from '@/shared-kernel/actor.js'

const REFERENCE_LENGTH = 5
const REFERENCE_ATTEMPTS = 5

@Injectable()
export class RequestService {
  constructor(
    private readonly requests: RequestRepository,
    private readonly catalogue: CatalogueService,
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
    private readonly context: ActingContext,
    private readonly parameters: Parameters,
  ) {}

  /** The patient asks every pharmacy that takes part, is open and is not paused. */
  async ask(patientId: string, wanted: readonly WantedMedicine[]): Promise<string> {
    return this.transactions.run(async () => {
      const limits = await this.parameters.current()
      assertCanBeAsked(wanted, limits)
      if (!(await this.catalogue.lockOffered(wanted.map(({ medicineId }) => medicineId)))) {
        throw new DomainError('not-found', 'This medicine is not in the list')
      }
      const submittedAt = new Date()
      const pharmacies = await this.directory.listAskable(submittedAt)
      if (pharmacies.length === 0) {
        throw new DomainError('no-pharmacy-available', 'No pharmacy can be asked at the moment')
      }
      const id = await this.#openWithFreeReference({
        patientId,
        wanted,
        pharmacyIds: pharmacies.map((pharmacy) => pharmacy.id),
        submittedAt,
        expiresAt: minutesAfter(submittedAt, limits.requestOpenMinutes),
        paramVersion: limits.version,
      })
      await this.live.publish([
        `patient:${patientId}`,
        ...pharmacies.map((pharmacy) => `pharmacy:${pharmacy.id}` as const),
      ])
      return id
    })
  }

  /**
   * The patient does not need the rest any more. What is reserved stays reserved, and nothing opens
   * the request again. Only while a medicine is free (FR-REQ-040, reduced).
   */
  async close(patientId: string, requestId: string): Promise<void> {
    await this.transactions.run(async () => {
      assertHasFreeMedicine(await this.#lockOwn(requestId, patientId))
      await this.requests.markClosed(requestId)
      const asked = await this.requests.askedPharmacies(requestId)
      await this.live.publish([
        `patient:${patientId}`,
        ...asked.map((pharmacyId) => `pharmacy:${pharmacyId}` as const),
      ])
    })
  }

  /** Called by the clock (FR-REQ-042). */
  async endOverdue(): Promise<void> {
    await this.context.asSystem(async () =>
      this.transactions.run(async () => {
        for (const { patientId, pharmacyIds } of await this.requests.endOverdue()) {
          await this.live.publish([
            `patient:${patientId}`,
            ...pharmacyIds.map((id) => `pharmacy:${id}` as const),
          ])
        }
      }),
    )
  }

  /** The pharmacy says which of the medicines it has. */
  async answer(
    member: Member,
    broadcastId: string,
    answers: readonly GivenAnswer[],
  ): Promise<void> {
    const { pharmacyId } = member
    await this.transactions.run(async () => {
      const asked = await this.requests.findAsked(broadcastId, pharmacyId)
      if (!asked) throw new DomainError('not-found', 'This pharmacy was not asked')
      assertAcceptsAnswers(asked)
      assertAnswersAll(
        asked.lines.map(({ id }) => id),
        answers,
      )
      await this.#lockActive(pharmacyId)
      if (!(await this.requests.addAnswers(asked, member, answers))) {
        throw new DomainError('already-answered', 'This pharmacy has already answered')
      }
      await this.live.publish([`patient:${asked.patientId}`, `pharmacy:${pharmacyId}`])
    })
  }

  /** The pharmacy corrects its answer for one medicine (FR-RSP-011). */
  async changeAnswer(member: Member, broadcastId: string, answer: GivenAnswer): Promise<void> {
    const { pharmacyId } = member
    const { lineId, status } = answer
    await this.transactions.run(async () => {
      const asked = await this.requests.lockAsked({ broadcastId }, pharmacyId)
      if (!asked?.lines.some(({ id }) => id === lineId)) {
        throw new DomainError('not-found', 'This pharmacy was not asked')
      }
      const isHeldHere = await this.requests.isHeldAt(lineId, pharmacyId)
      assertAnswerCanChange({ ...asked, isHeldHere })
      const current = await this.requests.currentAnswer(lineId, pharmacyId)
      if (!current) throw new DomainError('wrong-state', 'This pharmacy has not answered yet')
      // A second tap on the same button is not a change.
      if (current === status) return
      await this.#lockActive(pharmacyId)
      await this.requests.replaceAnswers(asked, member, [answer])
      await this.live.publish([`patient:${asked.patientId}`, `pharmacy:${pharmacyId}`])
    })
  }

  /** The requests that a patient sees, for modules that add something to them. */
  async recentOf(patientId: string): Promise<string[]> {
    return this.requests.recentOf(patientId)
  }

  /**
   * For the reservation module, inside its transaction: what may this patient reserve here? It has
   * to check by itself that nobody holds these medicines, and to call `settle` in the end.
   */
  async takeOffers(
    requestId: string,
    patientId: string,
    pharmacyId: string,
    lineIds: readonly string[],
  ): Promise<Offer[]> {
    assertHasFreeMedicine(await this.#lockOwn(requestId, patientId))
    const offers = await this.requests.offersOf(requestId, pharmacyId, lineIds)
    // The patient learns only that nothing is offered there, not why. That comes before the opening
    // hours, or "closed" would tell of a pharmacy that has it and was never shown (INV-11).
    if (offers.length < new Set(lineIds).size || !(await this.directory.lockActive(pharmacyId))) {
      throw new DomainError('not-offered', 'This pharmacy has not offered these medicines')
    }
    if (!(await this.directory.isOpen(pharmacyId))) {
      throw new DomainError('pharmacy-closed', 'This pharmacy is closed now')
    }
    return offers
  }

  /** For the reservation module: must come before it changes a reservation (SAD §10.5). */
  async lock(requestId: string): Promise<void> {
    await this.requests.lockState(requestId)
  }

  /**
   * For the reservation module: something was reserved, given back or collected. The state of the
   * request follows from that (FR-REQ-041, FR-REQ-042).
   */
  async settle(requestId: string): Promise<void> {
    await this.requests.settle(requestId)
  }

  /**
   * For the reservation module: the pharmacy failed, so it does not offer these medicines any more
   * (FR-RES-009) and the patient gets time to choose another one (FR-REQ-045).
   */
  async holdFailed(requestId: string, member: Member, lineIds: readonly string[]): Promise<void> {
    await this.openAgain(requestId)
    const asked = await this.requests.lockAsked({ requestId }, member.pharmacyId)
    if (!asked) throw new Error('A pharmacy without a broadcast had a reservation')
    // Over: nobody can choose any more, and the answers stay as they were.
    if (asked.state !== 'OPEN') return
    await this.requests.replaceAnswers(
      asked,
      member,
      lineIds.map((lineId) => ({ lineId, status: 'UNAVAILABLE' })),
    )
  }

  /** For the reservation module: not the patient's fault, so there is more time (FR-REQ-045). */
  async openAgain(requestId: string): Promise<void> {
    // It extends the request's own time, so it takes the values that the request began with.
    const { afterFailedHoldMinutes, reopenings } = await this.parameters.at(
      await this.requests.paramVersionOf(requestId),
    )
    const until = minutesAfter(new Date(), afterFailedHoldMinutes)
    if (!(await this.requests.reopen(requestId, until, reopenings))) {
      await this.requests.settle(requestId)
    }
  }

  /** For the reservation module: whoever has a request there sees this pharmacy as it is now. */
  async tellWhoAsks(pharmacyId: string): Promise<void> {
    const patients = await this.requests.patientsAskingAt(pharmacyId)
    await this.live.publish(patients.map((patientId) => `patient:${patientId}` as const))
  }

  async #openWithFreeReference(input: Omit<NewRequest, 'publicRef'>): Promise<string> {
    for (let attempt = 0; attempt < REFERENCE_ATTEMPTS; attempt += 1) {
      const publicRef = `R-${createReadableCode(REFERENCE_LENGTH, randomInt)}`
      const id = await this.requests.open({ ...input, publicRef })
      if (id) return id
    }
    throw new Error('No free reference found')
  }

  async #lockActive(pharmacyId: string): Promise<void> {
    if (!(await this.directory.lockActive(pharmacyId))) {
      throw new DomainError('pharmacy-not-active', 'This pharmacy does not take part now')
    }
  }

  async #lockOwn(requestId: string, patientId: string): Promise<RequestState> {
    const state = await this.requests.lockState(requestId, patientId)
    if (!state) throw new DomainError('not-found', 'This patient has no such request')
    return state
  }
}
