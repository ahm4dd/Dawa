import { Injectable } from '@nestjs/common'

import { RegistrationStep } from '@/modules/pharmacy/application/commands/registration-step.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { NewPharmacy } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'

/** An administrator copies a pharmacy from its papers on a page (FR-PHA-001). */
@Injectable()
export class RegisterAsAdministratorHandler {
  constructor(
    private readonly step: RegistrationStep,
    private readonly transactions: Transactions,
  ) {}

  /** Returns its ID. */
  async execute(accountId: string, pharmacy: NewPharmacy): Promise<string> {
    return this.transactions.run(async () => (await this.step.take(pharmacy, accountId)).id)
  }
}
