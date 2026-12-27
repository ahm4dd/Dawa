import { Injectable } from '@nestjs/common'

import { RequestReader } from '@/modules/discovery/application/ports/request-reader.js'
import { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

/**
 * The patient does not need the rest any more. What is reserved stays reserved, and nothing opens
 * the request again. Only while a medicine is free (FR-REQ-040, reduced).
 */
@Injectable()
export class CloseRequestHandler {
  constructor(
    private readonly requests: RequestRepository,
    private readonly reader: RequestReader,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  async execute(patientId: string, requestId: string): Promise<void> {
    await this.transactions.run(async () => {
      const request = await this.requests.load(requestId, patientId)
      if (!request) throw new DomainError('not-found', 'This patient has no such request')
      request.close()
      await this.requests.save(request)
      const asked = await this.reader.askedPharmacies(requestId)
      await this.live.publish([
        `patient:${patientId}`,
        ...asked.map((pharmacyId) => `pharmacy:${pharmacyId}` as const),
      ])
    })
  }
}
