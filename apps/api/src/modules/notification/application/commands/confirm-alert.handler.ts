import { Injectable } from '@nestjs/common'

import { Alerts } from '@/modules/notification/application/ports/alerts.js'
import { Receipts } from '@/modules/notification/application/ports/receipts.js'
import { Transactions } from '@/shared-kernel/transactions.js'

/**
 * A device says that it has shown an alert (FR-NOT-015). Whoever sends something else learns
 * nothing: an unknown, used or late receipt gets the same answer.
 */
@Injectable()
export class ConfirmAlertHandler {
  constructor(
    private readonly alerts: Alerts,
    private readonly receipts: Receipts,
    private readonly transactions: Transactions,
  ) {}

  async execute(token: string): Promise<void> {
    const hash = this.receipts.hashOf(token)
    await this.transactions.run(async () => this.alerts.confirm(hash))
  }
}
