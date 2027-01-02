import { Injectable } from '@nestjs/common'

import { Transactions } from '@/shared-kernel/transactions.js'

import { AlertNeed } from './alert-need.js'
import { AlertStaff } from './alert-staff.js'

/** A pharmacy was asked, and its staff are told on their phones (FR-NOT-001). */
@Injectable()
export class AlertAboutRequestHandler {
  constructor(
    private readonly need: AlertNeed,
    private readonly staff: AlertStaff,
    private readonly transactions: Transactions,
  ) {}

  async execute(requestId: string, pharmacyId: string): Promise<void> {
    await this.transactions.run(async () => {
      const work = { kind: 'request', requestId, pharmacyId } as const
      const until = await this.need.until(work)
      if (until) await this.staff.about(work, until)
    })
  }
}
