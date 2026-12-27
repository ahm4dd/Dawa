import { Injectable } from '@nestjs/common'

import { CatalogueService } from '@/modules/catalogue/index.js'
import { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'
import { assertCanBeAsked } from '@/modules/discovery/domain/aggregates/request.js'
import { RequestReference } from '@/modules/discovery/domain/value-objects/request-reference.vo.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Random } from '@/shared-kernel/random.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { NewRequest } from '@/modules/discovery/application/ports/request.repository.js'
import type { WantedMedicine } from '@/modules/discovery/domain/aggregates/request.js'

const REFERENCE_ATTEMPTS = 5

/** The patient asks every pharmacy that takes part, is open and is not paused. */
@Injectable()
export class SubmitRequestHandler {
  constructor(
    private readonly requests: RequestRepository,
    private readonly catalogue: CatalogueService,
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
    private readonly parameters: Parameters,
    private readonly time: Time,
    private readonly random: Random,
  ) {}

  async execute(patientId: string, wanted: readonly WantedMedicine[]): Promise<string> {
    return this.transactions.run(async () => {
      const limits = await this.parameters.current()
      assertCanBeAsked(wanted, limits)
      if (!(await this.catalogue.lockOffered(wanted.map(({ medicineId }) => medicineId)))) {
        throw new DomainError('not-found', 'This medicine is not in the list')
      }
      const submittedAt = await this.time.now()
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

  async #openWithFreeReference(input: Omit<NewRequest, 'publicRef'>): Promise<string> {
    for (let attempt = 0; attempt < REFERENCE_ATTEMPTS; attempt += 1) {
      const publicRef = RequestReference.create((limit) => this.random.below(limit)).toString()
      const id = await this.requests.open({ ...input, publicRef })
      if (id) return id
    }
    throw new Error('No free reference found')
  }
}
