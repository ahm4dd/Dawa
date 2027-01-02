import { Injectable } from '@nestjs/common'

import { DecisionStep } from '@/modules/pharmacy/application/commands/decision-step.js'
import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { AskedDecision } from '@/modules/pharmacy/application/commands/decision-step.js'

/** Who may take part, decided on a page by whoever is signed in there (FR-ADM-002 to 004). */
@Injectable()
export class DecideAsAdministratorHandler {
  constructor(
    private readonly pharmacies: PharmacyRepository,
    private readonly step: DecisionStep,
    private readonly transactions: Transactions,
  ) {}

  async execute(accountId: string, pharmacyId: string, asked: AskedDecision): Promise<void> {
    await this.transactions.run(async () => {
      const pharmacy = await this.pharmacies.loadById(pharmacyId)
      if (!pharmacy) throw new DomainError('not-found', 'No such pharmacy')
      await this.step.take(pharmacy, asked, accountId)
    })
  }
}
