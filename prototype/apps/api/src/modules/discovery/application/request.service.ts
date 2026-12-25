import { Injectable } from '@nestjs/common'

import { LiveService } from '@/app/live/live.service.js'
import { CatalogueRepository } from '@/modules/catalogue/index.js'
import { RequestRepository } from '@/modules/discovery/application/request.repository.js'
import {
  assertAcceptsAnswers,
  assertCanBeReserved,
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
import type { AnswerStatus } from '@/modules/discovery/domain/request.js'

@Injectable()
export class RequestService {
  constructor(
    private readonly requests: RequestRepository,
    private readonly catalogue: CatalogueRepository,
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
  ) {}

  /** The patient asks every pharmacy for one medicine. */
  async ask(patientId: string, medicineId: string, packs: number): Promise<string> {
    return this.transactions.run(async () => {
      const medicines = await this.catalogue.list()
      if (!medicines.some(({ id }) => id === medicineId)) {
        throw new DomainError('not-found', 'This medicine is not in the list')
      }
      const pharmacies = await this.directory.list()
      const submittedAt = new Date()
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

  async listForPatient(patientId: string): Promise<PatientRequestView[]> {
    return this.requests.listForPatient(patientId, MAX_VISIBLE_OFFERS)
  }

  async listForPharmacy(pharmacyId: string): Promise<BoardEntry[]> {
    return this.requests.listForPharmacy(pharmacyId)
  }

  /** The pharmacy says whether it has the medicine. */
  async answer(pharmacyId: string, broadcastId: string, status: AnswerStatus): Promise<void> {
    await this.transactions.run(async () => {
      const line = await this.requests.findAsked(broadcastId, pharmacyId)
      if (!line) throw new DomainError('not-found', 'This pharmacy was not asked')
      assertAcceptsAnswers(line.state)
      if (!(await this.requests.addAnswer(line, pharmacyId, status))) {
        throw new DomainError('already-answered', 'This pharmacy has already answered')
      }
      await this.live.publish([`patient:${line.patientId}`, `pharmacy:${pharmacyId}`])
    })
  }

  /** For the reservation module, inside its transaction: what may this patient reserve here? */
  async takeOffers(requestId: string, patientId: string, pharmacyId: string): Promise<Offer[]> {
    const state = await this.requests.lockState(requestId, patientId)
    if (!state) throw new DomainError('not-found', 'This patient has no such request')
    assertCanBeReserved(state)
    const offers = await this.requests.offersOf(requestId, pharmacyId)
    if (offers.length === 0) {
      throw new DomainError('not-offered', 'This pharmacy has not offered the medicine')
    }
    await this.requests.markSatisfied(requestId)
    return offers
  }
}
