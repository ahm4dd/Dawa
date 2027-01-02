import { Injectable } from '@nestjs/common'

import { RecallRepository } from '@/modules/catalogue/application/ports/recall.repository.js'
import { BatchNumber } from '@/modules/catalogue/domain/value-objects/batch-number.vo.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Jobs } from '@/shared-kernel/jobs.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { RECALL_RECORDED } from './recall-recorded.job.js'

import type { NewRecall } from '@/modules/catalogue/application/ports/recall.repository.js'

/**
 * From now on pharmacies are warned. Without a brand and a batch nobody can ask for the medicine or
 * offer it any more (FR-ADM-040, FR-ADM-042).
 */
@Injectable()
export class RecordRecallHandler {
  constructor(
    private readonly recalls: RecallRepository,
    private readonly transactions: Transactions,
    private readonly time: Time,
    private readonly live: LiveNews,
    private readonly jobs: Jobs,
  ) {}

  async execute(administratorId: string, recall: Omit<NewRecall, 'by' | 'at'>): Promise<void> {
    const batch = recall.batch === null ? null : BatchNumber.fromTyped(recall.batch).toString()
    await this.transactions.run(async () => {
      if (!(await this.recalls.lockMedicine(recall.medicineId))) {
        throw new DomainError('not-found', 'No such medicine')
      }
      const at = await this.time.now()
      const recallId = await this.recalls.record({ ...recall, batch, by: administratorId, at })
      if (!recallId) {
        throw new DomainError('recalled-already', 'The same packs are recalled already')
      }
      await this.jobs.add(RECALL_RECORDED, { recallId })
      // Nobody knows here which pages show the medicine. Recalls are rare enough to tell them all.
      await this.live.publishToEveryone('changed')
    })
  }
}
