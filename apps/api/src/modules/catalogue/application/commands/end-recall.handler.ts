import { Injectable } from '@nestjs/common'

import { RecallRepository } from '@/modules/catalogue/application/ports/recall.repository.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

/** The authority has lifted it, or it was recorded by mistake. It stays on record. */
@Injectable()
export class EndRecallHandler {
  constructor(
    private readonly recalls: RecallRepository,
    private readonly transactions: Transactions,
    private readonly time: Time,
    private readonly live: LiveNews,
  ) {}

  async execute(administratorId: string, recallId: string): Promise<void> {
    await this.transactions.run(async () => {
      const medicineId = await this.recalls.medicineOf(recallId)
      if (medicineId === undefined) throw new DomainError('not-found', 'No such recall')
      // The medicine is the first lock, as for everybody else who uses it.
      await this.recalls.lockMedicine(medicineId)
      const at = await this.time.now()
      if (!(await this.recalls.end({ id: recallId, by: administratorId, at }))) {
        throw new DomainError('wrong-state', 'This recall has ended already')
      }
      await this.live.publishToEveryone('changed')
    })
  }
}
