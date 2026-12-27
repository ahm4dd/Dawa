import { Injectable } from '@nestjs/common'

import { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

/** Called by the clock (FR-REQ-042). */
@Injectable()
export class EndOverdueRequestsHandler {
  constructor(
    private readonly requests: RequestRepository,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
    private readonly acting: ActingAs,
  ) {}

  async execute(): Promise<void> {
    await this.acting.asSystem(async () =>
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
}
