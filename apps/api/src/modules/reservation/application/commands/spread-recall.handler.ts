import { Injectable } from '@nestjs/common'

import { Recalls } from '@/modules/catalogue/index.js'
import { ReservationReader } from '@/modules/reservation/application/ports/reservation-reader.js'
import { Jobs } from '@/shared-kernel/jobs.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { RECALL_CONCERNS_PHARMACY } from './recall-concerns-pharmacy.job.js'

/** Finds the pharmacies that hold a recalled medicine for somebody (FR-ADM-044). */
@Injectable()
export class SpreadRecallHandler {
  constructor(
    private readonly recalls: Recalls,
    private readonly reservations: ReservationReader,
    private readonly jobs: Jobs,
    private readonly transactions: Transactions,
  ) {}

  async execute(recallId: string): Promise<void> {
    await this.transactions.run(async () => {
      const medicineId = await this.recalls.medicineOf(recallId)
      if (!medicineId) return
      for (const pharmacyId of await this.reservations.pharmaciesHolding(medicineId)) {
        await this.jobs.add(RECALL_CONCERNS_PHARMACY, { recallId, pharmacyId })
      }
    })
  }
}
