import { Injectable } from '@nestjs/common'

import { Transactions } from '@/shared-kernel/transactions.js'

import { AlertNeed } from './alert-need.js'
import { AlertStaff } from './alert-staff.js'

/** A pharmacy holds a medicine that was recalled, and its staff are told on their phones (FR-ADM-044). */
@Injectable()
export class AlertAboutRecallHandler {
  constructor(
    private readonly need: AlertNeed,
    private readonly staff: AlertStaff,
    private readonly transactions: Transactions,
  ) {}

  async execute(recallId: string, pharmacyId: string): Promise<void> {
    await this.transactions.run(async () => {
      const work = { kind: 'recall', recallId, pharmacyId } as const
      const until = await this.need.until(work)
      if (until) await this.staff.about(work, until)
    })
  }
}
