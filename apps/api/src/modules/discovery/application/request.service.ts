import { Injectable } from '@nestjs/common'

import { ActingContext } from '@/app/audit/acting.js'
import { LiveService } from '@/app/live/live.service.js'
import { CatalogueService } from '@/modules/catalogue/index.js'
import { RequestRepository } from '@/modules/discovery/application/request.repository.js'
import {
  assertAcceptsAnswers,
  assertAnswerCanChange,
  assertNothingReserved,
  MAX_VISIBLE_OFFERS,
} from '@/modules/discovery/domain/request.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { DEADLINES, minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  BoardEntry,
  Offer,
  PatientRequestView,
} from '@/modules/discovery/application/request.repository.js'
import type { AnswerStatus, RequestState } from '@/modules/discovery/domain/request.js'
import type { OpenCard } from '@/modules/pharmacy/index.js'
import type { Member } from '@/shared-kernel/actor.js'

@Injectable()
export class RequestService {
  constructor(
    private readonly requests: RequestRepository,
    private readonly catalogue: CatalogueService,
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
    private readonly context: ActingContext,
  ) {}

  /** The patient asks every pharmacy that takes part, is open and is not paused for one medicine. */
  async ask(patientId: string, medicineId: string, packs: number): Promise<string> {
    return this.transactions.run(async () => {
      if (!(await this.catalogue.isOffered(medicineId))) {
        throw new DomainError('not-found', 'This medicine is not in the list')
      }
      const submittedAt = new Date()
      const pharmacies = await this.directory.listAskable(submittedAt)
      if (pharmacies.length === 0) {
        throw new DomainError('no-pharmacy-available', 'No pharmacy can be asked at the moment')
      }
      const id = await this.requests.open({
        patientId,
        medicineId,
        packs,
        pharmacyIds: pharmacies.map((pharmacy) => pharmacy.id),
        submittedAt,
        expiresAt: minutesAfter(submittedAt, DEADLINES.requestOpen),
      })
      await this.live.publish([
        `patient:${patientId}`,
        ...pharmacies.map((pharmacy) => `pharmacy:${pharmacy.id}` as const),
      ])
      return id
    })
  }

  /** The patient does not need it any more. Only while nothing is reserved (FR-REQ-040, reduced). */
  async close(patientId: string, requestId: string): Promise<void> {
    await this.transactions.run(async () => {
      assertNothingReserved(await this.#lockOwn(requestId, patientId))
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

  async listForPatient(patientId: string): Promise<PatientRequestView<OpenCard>[]> {
    const views = await this.requests.listForPatient(patientId, MAX_VISIBLE_OFFERS)
    const openings = await this.directory.openings(
      views.flatMap(({ offers }) => offers.map(({ pharmacy }) => pharmacy.id)),
    )
    return views.map((view) => ({
      ...view,
      offers: view.offers.map(({ pharmacy, answeredAt }) => ({
        pharmacy: { ...pharmacy, openings: openings.get(pharmacy.id) ?? [] },
        answeredAt,
      })),
    }))
  }

  async listForPharmacy(pharmacyId: string): Promise<BoardEntry[]> {
    return this.requests.listForPharmacy(pharmacyId)
  }

  /** The pharmacy says whether it has the medicine. */
  async answer(member: Member, broadcastId: string, status: AnswerStatus): Promise<void> {
    const { pharmacyId } = member
    await this.transactions.run(async () => {
      const line = await this.requests.findAsked(broadcastId, pharmacyId)
      if (!line) throw new DomainError('not-found', 'This pharmacy was not asked')
      assertAcceptsAnswers(line)
      await this.#lockActive(pharmacyId)
      if (!(await this.requests.addAnswer(line, member, status))) {
        throw new DomainError('already-answered', 'This pharmacy has already answered')
      }
      await this.live.publish([`patient:${line.patientId}`, `pharmacy:${pharmacyId}`])
    })
  }

  /** The pharmacy corrects its answer (FR-RSP-011). */
  async changeAnswer(member: Member, broadcastId: string, status: AnswerStatus): Promise<void> {
    const { pharmacyId } = member
    await this.transactions.run(async () => {
      const line = await this.requests.lockAsked({ broadcastId }, pharmacyId)
      if (!line) throw new DomainError('not-found', 'This pharmacy was not asked')
      assertAnswerCanChange(line)
      const current = await this.requests.currentAnswer(line, pharmacyId)
      if (!current) throw new DomainError('wrong-state', 'This pharmacy has not answered yet')
      // A second tap on the same button is not a change.
      if (current === status) return
      await this.#lockActive(pharmacyId)
      await this.requests.replaceAnswer(line, member, status)
      await this.live.publish([`patient:${line.patientId}`, `pharmacy:${pharmacyId}`])
    })
  }

  /** For the reservation module, inside its transaction: what may this patient reserve here? */
  async takeOffers(requestId: string, patientId: string, pharmacyId: string): Promise<Offer[]> {
    assertNothingReserved(await this.#lockOwn(requestId, patientId))
    const offers = await this.requests.offersOf(requestId, pharmacyId)
    // The patient learns only that nothing is offered there, not why.
    if (offers.length === 0 || !(await this.directory.lockActive(pharmacyId))) {
      throw new DomainError('not-offered', 'This pharmacy has not offered the medicine')
    }
    if (!(await this.directory.isOpen(pharmacyId))) {
      throw new DomainError('pharmacy-closed', 'This pharmacy is closed now')
    }
    await this.requests.markSatisfied(requestId)
    return offers
  }

  /** For the reservation module: must come before it changes a reservation (SAD §10.5). */
  async lock(requestId: string): Promise<void> {
    await this.requests.lockState(requestId)
  }

  /** For the reservation module: the patient gave it back (FR-REQ-041). */
  async release(requestId: string): Promise<void> {
    await this.requests.release(requestId)
  }

  /** For the reservation module: the patient has the medicine. */
  async finish(requestId: string): Promise<void> {
    await this.requests.finish(requestId)
  }

  /**
   * For the reservation module: the pharmacy failed, so it does not offer the medicine any more
   * (FR-RES-009) and the patient gets time to choose another one (FR-REQ-045).
   */
  async holdFailed(requestId: string, member: Member): Promise<void> {
    await this.openAgain(requestId)
    const line = await this.requests.lockAsked({ requestId }, member.pharmacyId)
    if (!line) throw new Error('A pharmacy without a broadcast had a reservation')
    // Over: nobody can choose any more, and the answers stay as they were.
    if (line.state !== 'OPEN') return
    await this.requests.replaceAnswer(line, member, 'UNAVAILABLE')
  }

  /** For the reservation module: not the patient's fault, so there is more time (FR-REQ-045). */
  async openAgain(requestId: string): Promise<void> {
    const until = minutesAfter(new Date(), DEADLINES.afterFailedHold)
    if (!(await this.requests.reopen(requestId, until))) await this.requests.release(requestId)
  }

  /** For the reservation module: whoever has a request there sees this pharmacy as it is now. */
  async tellWhoAsks(pharmacyId: string): Promise<void> {
    const patients = await this.requests.patientsAskingAt(pharmacyId)
    await this.live.publish(patients.map((patientId) => `patient:${patientId}` as const))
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
