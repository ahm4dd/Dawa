import { Injectable } from '@nestjs/common'

import { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Transactions } from '@/shared-kernel/transactions.js'

/**
 * Called by the clock. What a patient has typed says something about their health, so it stays only
 * `P-69` days. The line stays, without its text (INV-25).
 */
@Injectable()
export class ForgetTypedNamesHandler {
  constructor(
    private readonly requests: RequestRepository,
    private readonly parameters: Parameters,
    private readonly transactions: Transactions,
    private readonly acting: ActingAs,
  ) {}

  async execute(): Promise<void> {
    await this.acting.asSystem(async () =>
      this.transactions.run(async () => {
        const { typedNameDays } = await this.parameters.current()
        await this.requests.forgetTypedNames(typedNameDays)
      }),
    )
  }
}
